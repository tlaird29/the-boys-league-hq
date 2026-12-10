
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  db,
} from "../../../../lib/yahoo";

import {
  getNewsletterAuthorization,
} from "../../../../lib/newsletter-authorization";

import {
  getNewsletterDraftRevision,
  validNewsletterDraftRevision,
  newsletterDraftRevisionMatches,
  nextNewsletterDraftTimestamp,
} from "../../../../lib/newsletter-draft-revision";

import {
  validateEditorApproval,
} from "../../../../lib/newsletter-editor-approval";

import {
  approveAndPublishNewsletter,
} from "../../../../lib/newsletter-approval-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Section = {
  id: string;
  title: string;
  body: string;
};

type HistoryEntry = {
  at: string;
  reason: string;
  sections: Section[];
};

const ids = [
  "intro",
  "matchup-1",
  "matchup-2",
  "matchup-3",
  "matchup-4",
  "matchup-5",
  "awards",
  "closing",
];

const defaults: Section[] =
  ids.map((id, i) => ({
    id,

    title:
      i === 0
        ? "Opening Monologue"
        : i === 6
          ? "GOAT & BUM"
          : i === 7
            ? "Closing"
            : `Matchup ${i}`,

    body:
      i === 7
        ? "ICE TF UP! 🏈"
        : "",
  }));

function result(
  data: Record<string, unknown>,
  status = 200
) {

  return NextResponse.json(data, {
    status,

    headers: {
      "Cache-Control":
        "private, no-store",
    },
  });
}

function validSections(
  value: unknown
): value is Section[] {

  return (
    Array.isArray(value) &&
    value.length === ids.length &&
    value.every(
      (section, index) =>
        section !== null &&
        typeof section === "object" &&
        section.id === ids[index] &&
        typeof section.title === "string" &&
        section.title.length <= 120 &&
        typeof section.body === "string" &&
        section.body.length <= 12000
    )
  );
}

function validHistory(
  value: unknown
): HistoryEntry[] {

  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    item =>
      item !== null &&
      typeof item === "object" &&
      typeof item.at === "string" &&
      typeof item.reason === "string" &&
      validSections(item.sections)
  ).slice(-20);
}

function weekYear(req: NextRequest) {

  const year = Number(
    req.nextUrl.searchParams.get("year")
  );

  const week = Number(
    req.nextUrl.searchParams.get("week")
  );

  return (
    Number.isInteger(year) &&
    year >= 2020 &&
    year <= 2100 &&
    Number.isInteger(week) &&
    week >= 1 &&
    week <= 20
  )
    ? { year, week }
    : null;
}

async function load(
  year: number,
  week: number
) {

  const { data, error } =
    await db()
      .from("weekly_newsletter_drafts")
      .select("*")
      .eq("year", year)
      .eq("week", week)
      .maybeSingle();

  if (error) throw error;

  return data;
}

function conflict() {

  return result(
    {
      error:
        "A newer revision exists. " +
        "Copy any unsaved edits before " +
        "reloading the latest draft.",

      conflict: true,

      published: false,
    },
    409
  );
}

export async function GET(
  req: NextRequest
) {

  if (!await commissioner()) {

    return result(
      { error: "Commissioner only." },
      403
    );
  }

  const w = weekYear(req);

  if (!w) {

    return result(
      { error: "Invalid season/week." },
      400
    );
  }

  try {

    const draft =
      await load(w.year, w.week);

    return result({

      draft,

      defaults,

      revision:
        getNewsletterDraftRevision(draft),

      authorization:
        getNewsletterAuthorization(),
    });

  } catch {

    return result(
      {
        error:
          "Could not load newsletter.",
      },
      500
    );
  }
}

export async function POST(
  req: NextRequest
) {

  const user =
    await commissioner();

  if (!user) {

    return result(
      { error: "Commissioner only." },
      403
    );
  }

  const origin =
    req.headers.get("origin");

  const fetchSite =
    req.headers.get("sec-fetch-site");

  if (
    origin !== req.nextUrl.origin ||
    fetchSite === "cross-site"
  ) {

    return result(
      {
        error:
          "Invalid request origin.",
      },
      403
    );
  }

  const w = weekYear(req);

  if (!w) {

    return result(
      {
        error:
          "Invalid season/week.",
      },
      400
    );
  }

  let body: Record<string, unknown>;

  try {

    const contentType =
      req.headers.get("content-type") ??
      "";

    if (
      !contentType
        .toLowerCase()
        .includes("application/json")
    ) {

      return result(
        {
          error:
            "JSON content required.",
        },
        415
      );
    }

    const raw = await req.text();

    if (raw.length > 250000) {

      return result(
        {
          error:
            "Request is too large.",
        },
        413
      );
    }

    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {

      return result(
        {
          error:
            "Invalid request.",
        },
        400
      );
    }

    body = parsed;

  } catch {

    return result(
      { error: "Invalid JSON." },
      400
    );
  }

  const action =
    String(body.action ?? "");

  if (
    ![
      "save",
      "regenerate",
      "approve",
      "restore",
    ].includes(action)
  ) {

    return result(
      { error: "Unknown action." },
      400
    );
  }

  const authorization =
    getNewsletterAuthorization();

  if (action === "approve") {

    if (
      !authorization.publicationAuthorized ||
      !authorization.verifiedDraftIntegration ||
      !authorization.publicationEnabled ||
      process.env.NEWSLETTER_VERIFIED_DELIVERY
        !== "enabled" ||
      process.env.NEWSLETTER_VERIFIED_PUBLICATION
        !== "enabled"
    ) {

      return result(
        {
          error:
            "Publication remains disabled " +
            "until verified data and " +
            "authorization are available.",

          authorization,

          published: false,
        },
        403
      );
    }

    try {

      const existing =
        await load(w.year, w.week);

      const validation =
        validateEditorApproval(
          existing,
          {
            year: w.year,
            week: w.week,
            expectedRevision:
              body.expectedRevision,
          }
        );

      if (
        validation.status === "conflict"
      ) {
        return conflict();
      }

      if (
        validation.status === "not-found"
      ) {

        return result(
          {
            error:
              "Save the newsletter before approving.",
            published: false,
          },
          404
        );
      }

      if (
        validation.status !== "ready"
      ) {

        return result(
          {
            error:
              "A valid saved revision is required.",
            published: false,
          },
          400
        );
      }

      if (
        !validSections(body.sections) ||
        JSON.stringify(body.sections) !==
          JSON.stringify(existing.sections)
      ) {

        return result(
          {
            error:
              "Unsaved changes detected. " +
              "Save and verify the edition before approving.",

            published: false,
          },
          409
        );
      }

      const approval =
        await approveAndPublishNewsletter(
          db(),
          {
            identity:
              validation.identity,

            commissionerId:
              user.id,

            commissionerAuthenticated:
              true,
          }
        );

      if (
        approval.status === "published" &&
        approval.published
      ) {

        return result({

          ok: true,

          published: true,

          approvalRecorded: true,

          authorization,

          message:
            "Newsletter approved and published.",
        });
      }

      if (
        approval.status === "conflict"
      ) {
        return conflict();
      }

      const errors: Record<string, string> = {

        blocked:
          "Publication is not activated.",

        invalid:
          "Invalid approval request.",

        "not-found":
          "Saved newsletter not found.",

        ineligible:
          "This revision has not satisfied all " +
          "verification and delivery requirements.",

        "approved-not-published":
          "Approval was recorded, but publication " +
          "did not complete. Verify the saved status " +
          "before retrying.",

        uncertain:
          "The approval or publication outcome is " +
          "uncertain. Verify the saved status before retrying.",

        failed:
          "Newsletter approval could not complete.",
      };

      const responseStatus =
        approval.status === "blocked"
          ? 403
          : approval.status === "invalid"
            ? 400
            : approval.status === "not-found"
              ? 404
              : approval.status === "ineligible" ||
                approval.status === "approved-not-published"
                ? 409
                : 503;

      return result(
        {
          error:
            errors[approval.status] ||
            "Newsletter publication did not complete.",

          authorization,

          approvalRecorded:
            approval.approvalRecorded,

          published: false,

          conflict:
            approval.status === "uncertain" ||
            approval.status === "approved-not-published",
        },
        responseStatus
      );

    } catch {

      return result(
        {
          error:
            "Approval status could not be verified. " +
            "Reload the edition before retrying.",

          conflict: true,

          published: false,
        },
        503
      );
    }
  }

  if (action === "regenerate") {

    return result(
      {
        error:
          "Live AI regeneration is " +
          "currently disabled. Manual " +
          "editing remains available.",

        authorization,

        aiRequests: 0,
      },
      403
    );
  }

  if (
    !validNewsletterDraftRevision(
      body.expectedRevision
    )
  ) {

    return result(
      {
        error:
          "Reload the editor before saving. " +
          "A valid draft revision is required.",
      },
      428
    );
  }

  try {

    const existing =
      await load(w.year, w.week);

    if (
      existing &&
      existing.status !== "draft"
    ) {

      return result(
        {
          error:
            "This edition is locked. " +
            "Only draft editions may be edited.",
        },
        409
      );
    }

    if (
      !newsletterDraftRevisionMatches(
        body.expectedRevision,
        existing
      )
    ) {
      return conflict();
    }

    const current: Section[] =
      validSections(existing?.sections)
        ? existing.sections
        : defaults;

    const history =
      validHistory(existing?.history);

    let sections: Section[];

    let reason: string;

    if (action === "restore") {

      const index = body.index;

      if (
        typeof index !== "number" ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= history.length
      ) {

        return result(
          {
            error:
              "Invalid history version.",
          },
          400
        );
      }

      sections =
        history[index].sections;

      reason =
        "Restored version";

    } else {

      if (!validSections(body.sections)) {

        return result(
          {
            error:
              "Invalid section content.",
          },
          400
        );
      }

      sections =
        body.sections.map(section => ({
          id: section.id,
          title: section.title,
          body: section.body,
        }));

      reason =
        "Manual edit";
    }

    if (
      existing &&
      JSON.stringify(sections) ===
        JSON.stringify(current)
    ) {

      return result({

        ok: true,

        sections: current,

        history,

        revision:
          getNewsletterDraftRevision(existing),

        authorization,

        message:
          "No changes needed. Draft is already saved.",

        published: false,

        aiRequests: 0,

        emailsSent: 0,
      });
    }

    const now =
      nextNewsletterDraftTimestamp(
        existing?.updated_at
      );

    const nextHistory = [
      ...history,

      {
        at: now,
        reason,
        sections: current,
      },
    ].slice(-20);

    const changes = {

      sections,

      history: nextHistory,

      updated_at: now,

      notification_status:
        "pending",

      notification_sent_at:
        null,

      notification_message_id:
        null,
    };

    let saved;

    if (existing) {

      const { data, error } =
        await db()
          .from("weekly_newsletter_drafts")
          .update(changes)
          .eq("id", existing.id)
          .eq("status", "draft")
          .eq(
            "updated_at",
            existing.updated_at
          )
          .select("*")
          .maybeSingle();

      if (error) throw error;

      if (!data) {
        return conflict();
      }

      saved = data;

    } else {

      const { data, error } =
        await db()
          .from("weekly_newsletter_drafts")
          .insert({

            year: w.year,

            week: w.week,

            status: "draft",

            ...changes,
          })
          .select("*")
          .single();

      if (error) {

        if (error.code === "23505") {
          return conflict();
        }

        throw error;
      }

      saved = data;
    }

    if (!saved) {

      throw new Error(
        "Saved draft was not returned."
      );
    }

    return result({

      ok: true,

      sections: saved.sections,

      history: saved.history,

      revision:
        getNewsletterDraftRevision(saved),

      authorization,

      message:
        action === "restore"
          ? "Previous version restored."
          : "Draft saved successfully.",

      published: false,

      aiRequests: 0,

      emailsSent: 0,
    });

  } catch (error) {

    console.error(
      "Newsletter editor failed:",

      error instanceof Error
        ? error.message
        : "Database operation failed."
    );

    return result(
      {
        error:
          "Could not save newsletter. " +
          "Check Vercel logs.",
      },
      500
    );
  }
}
