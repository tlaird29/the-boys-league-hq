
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
  );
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
    return result({
      draft:
        await load(w.year, w.week),

      defaults,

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
  if (!await commissioner()) {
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

  try {
    const existing =
      await load(w.year, w.week);

    if (
      existing?.status === "approved" ||
      existing?.status === "published"
    ) {
      return result(
        {
          error:
            "This edition is locked. " +
            "Published newsletters " +
            "cannot be edited.",
        },
        409
      );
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
      const index =
        Number(body.index);

      if (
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
        body.sections;

      reason =
        "Manual edit";
    }

    const now =
      new Date().toISOString();

    const nextHistory = [
      ...history,

      {
        at: now,
        reason,
        sections: current,
      },
    ].slice(-20);

    if (existing) {
      const { data: saved, error } =
        await db()
          .from("weekly_newsletter_drafts")
          .update({
            sections,

            history: nextHistory,

            updated_at: now,

            notification_status:
              "pending",

            notification_sent_at:
              null,

            notification_message_id:
              null,
          })
          .eq("id", existing.id)
          .eq("status", "draft")
          .eq(
            "updated_at",
            existing.updated_at
          )
          .select("id")
          .maybeSingle();

      if (error) throw error;

      if (!saved) {
        return result(
          {
            error:
              "Edition changed. Refresh " +
              "before editing again.",
          },
          409
        );
      }

    } else {
      const { error } =
        await db()
          .from("weekly_newsletter_drafts")
          .insert({
            year: w.year,

            week: w.week,

            sections,

            history: nextHistory,

            status: "draft",

            notification_status:
              "pending",

            updated_at: now,
          });

      if (error) {
        if (error.code === "23505") {
          return result(
            {
              error:
                "This edition was created " +
                "elsewhere. Refresh.",
            },
            409
          );
        }

        throw error;
      }
    }

    return result({
      ok: true,

      sections,

      history: nextHistory,

      authorization,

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
