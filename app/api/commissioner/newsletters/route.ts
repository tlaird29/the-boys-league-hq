
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  createServerClient,
} from "@supabase/ssr";

import {
  db,
} from "../../../../lib/yahoo";

import {
  getNewsletterAuthorization,
} from "../../../../lib/newsletter-authorization";

import {
  getNewsletterDraftRevision,
} from "../../../../lib/newsletter-draft-revision";

import {
  approveAndPublishNewsletter,
} from "../../../../lib/newsletter-approval-service";

import {
  validArticleSections,
} from "../../../../lib/newsletter-article-generation";

import {
  defaultNewsletterSections,
  validEditorSections,
  validEditorHistory,
  sameEditorSections,
  readEditorSelection,
} from "../../../../lib/newsletter-editor-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DRAFT_COLUMNS =
  "id,year,week,status,updated_at,sections,history";

function result(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function editorAuthorization() {
  return {
    ...getNewsletterAuthorization(),

    // Regeneration remains disabled until
    // verified weekly source loading is connected.
    regenerationEnabled: false,
  };
}

async function commissioner(
  req: NextRequest
): Promise<string | null> {
  const expected =
    process.env.COMMISSIONER_USER_ID?.trim();

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!expected || !url || !key) {
    return null;
  }

  try {
    const client = createServerClient(
      url,
      key,
      {
        cookies: {
          getAll() {
            return req.cookies.getAll();
          },
          setAll() {
            // Authentication is verified server-side.
            // Session refresh belongs to the auth middleware.
          },
        },
      }
    );

    const { data, error } =
      await client.auth.getUser();

    if (
      error ||
      !data.user ||
      data.user.id !== expected
    ) {
      return null;
    }

    return data.user.id;

  } catch {
    return null;
  }
}

function sameOrigin(
  req: NextRequest
): boolean {
  const origin =
    req.headers.get("origin");

  const fetchSite =
    req.headers.get("sec-fetch-site");

  return (
    origin === req.nextUrl.origin &&
    (
      !fetchSite ||
      fetchSite === "same-origin"
    )
  );
}

function conflict() {
  return result(
    {
      error:
        "This edition has changed. Reload the latest saved draft.",
      conflict: true,
    },
    409
  );
}

async function loadDraft(
  year: number,
  week: number
) {
  return db()
    .from("weekly_newsletter_drafts")
    .select(DRAFT_COLUMNS)
    .eq("year", year)
    .eq("week", week)
    .maybeSingle();
}

export async function GET(
  req: NextRequest
) {
  const commissionerId =
    await commissioner(req);

  if (!commissionerId) {
    return result(
      {
        error:
          "Commissioner authentication is required.",
      },
      401
    );
  }

  const selection =
    readEditorSelection(
      req.nextUrl.searchParams
    );

  if (!selection) {
    return result(
      { error: "Invalid edition." },
      400
    );
  }

  try {
    const { data, error } =
      await loadDraft(
        selection.year,
        selection.week
      );

    if (error) {
      return result(
        {
          error:
            "Could not load newsletter.",
        },
        500
      );
    }

    if (
      data &&
      (
        !validEditorSections(data.sections) ||
        !validEditorHistory(data.history)
      )
    ) {
      return result(
        {
          error:
            "The saved edition requires data review.",
        },
        409
      );
    }

    return result({
      draft: data ?? null,

      defaults:
        defaultNewsletterSections(
          selection.week
        ),

      revision:
        data
          ? getNewsletterDraftRevision(data)
          : "new",

      authorization:
        editorAuthorization(),
    });

  } catch {
    return result(
      {
        error:
          "Newsletter retrieval failed.",
      },
      500
    );
  }
}

export async function POST(
  req: NextRequest
) {
  const commissionerId =
    await commissioner(req);

  if (!commissionerId) {
    return result(
      {
        error:
          "Commissioner authentication is required.",
      },
      401
    );
  }

  if (
    !sameOrigin(req) ||
    !req.headers
      .get("content-type")
      ?.includes("application/json")
  ) {
    return result(
      {
        error:
          "Invalid request origin or content type.",
      },
      403
    );
  }

  const selection =
    readEditorSelection(
      req.nextUrl.searchParams
    );

  if (!selection) {
    return result(
      { error: "Invalid edition." },
      400
    );
  }

  const authorization =
    editorAuthorization();

  try {
    const raw = await req.text();

    if (
      Buffer.byteLength(raw, "utf8") >
      600000
    ) {
      return result(
        {
          error:
            "Newsletter request is too large.",
        },
        413
      );
    }

    let body: Record<string, unknown>;

    try {
      const parsed = JSON.parse(raw);

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        throw new Error("Invalid body");
      }

      body = parsed;

    } catch {
      return result(
        {
          error:
            "Invalid newsletter request.",
        },
        400
      );
    }

    if (
      ![
        "save",
        "restore",
        "regenerate",
        "approve",
      ].includes(String(body.action)) ||
      typeof body.expectedRevision !== "string"
    ) {
      return result(
        {
          error:
            "Invalid action or revision.",
        },
        400
      );
    }

    const { data: draft, error } =
      await loadDraft(
        selection.year,
        selection.week
      );

    if (error) {
      return result(
        {
          error:
            "Could not verify current draft.",
        },
        500
      );
    }

    const revision =
      draft
        ? getNewsletterDraftRevision(draft)
        : "new";

    if (
      revision !== body.expectedRevision
    ) {
      return conflict();
    }

    if (
      draft &&
      draft.status !== "draft"
    ) {
      return result(
        {
          error:
            "Published or approved editions are locked.",
        },
        409
      );
    }

    if (
      draft &&
      (
        !validEditorSections(draft.sections) ||
        !validEditorHistory(draft.history)
      )
    ) {
      return result(
        {
          error:
            "The saved edition requires data review.",
        },
        409
      );
    }

    if (body.action === "regenerate") {
      return result(
        {
          error:
            "Regeneration requires verified weekly source integration.",
          authorization,
        },
        403
      );
    }

    if (body.action === "approve") {
      if (
        !authorization.publicationEnabled ||
        !draft
      ) {
        return result(
          {
            error:
              "Publication is not authorized.",
            authorization,
          },
          403
        );
      }

      if (
        !validArticleSections(draft.sections) ||
        !validEditorSections(body.sections) ||
        !sameEditorSections(
          draft.sections,
          body.sections
        )
      ) {
        return result(
          {
            error:
              "Save and review the complete article before approval.",
          },
          409
        );
      }

      const approval =
        await approveAndPublishNewsletter(
          db(),
          {
            identity: {
              year: selection.year,
              week: selection.week,
              draftId: String(draft.id),
              revision,
            },
            commissionerId,
            commissionerAuthenticated: true,
          }
        );

      if (!approval.published) {
        return result(
          {
            error:
              `Publication not completed: ${approval.status}.`,
            approval,
            authorization,
          },
          409
        );
      }

      return result({
        published: true,
        approval,
        authorization,
        message:
          "Newsletter approved and published.",
      });
    }

    if (
      !authorization.manualEditingEnabled
    ) {
      return result(
        {
          error:
            "Manual editing is disabled.",
        },
        403
      );
    }

    let sections: unknown =
      body.sections;

    const history =
      draft && validEditorHistory(draft.history)
        ? [...draft.history]
        : [];

    if (body.action === "restore") {
      if (
        !draft ||
        typeof body.index !== "number" ||
        !Number.isInteger(body.index) ||
        body.index < 0 ||
        body.index >= history.length
      ) {
        return result(
          {
            error:
              "Invalid saved revision.",
          },
          400
        );
      }

      sections =
        history[body.index].sections;
    }

    if (!validEditorSections(sections)) {
      return result(
        {
          error:
            "Invalid article sections.",
        },
        400
      );
    }

    if (
      draft &&
      validEditorSections(draft.sections)
    ) {
      if (
        sameEditorSections(
          draft.sections,
          sections
        )
      ) {
        return result({
          sections,
          history,
          revision,
          authorization,
          message:
            "No changes to save.",
        });
      }

      history.unshift({
        at: new Date().toISOString(),
        reason:
          body.action === "restore"
            ? "Before revision restore"
            : "Before manual edit",
        sections: draft.sections,
      });
    }

    const changes = {
      sections,
      history,
      updated_at:
        new Date().toISOString(),
    };

    const client = db();

    const saved =
      draft
        ? await client
            .from("weekly_newsletter_drafts")
            .update(changes)
            .eq("id", draft.id)
            .eq("status", "draft")
            .eq("updated_at", draft.updated_at)
            .select(DRAFT_COLUMNS)
            .maybeSingle()
        : await client
            .from("weekly_newsletter_drafts")
            .insert({
              ...changes,
              year: selection.year,
              week: selection.week,
              status: "draft",
            })
            .select(DRAFT_COLUMNS)
            .single();

    if (
      saved.error?.code === "23505" ||
      (!saved.error && !saved.data)
    ) {
      return conflict();
    }

    if (saved.error || !saved.data) {
      return result(
        {
          error:
            "Newsletter save failed.",
        },
        500
      );
    }

    return result({
      sections:
        saved.data.sections,

      history:
        saved.data.history,

      revision:
        getNewsletterDraftRevision(
          saved.data
        ),

      authorization,

      published: false,

      message:
        body.action === "restore"
          ? "Previous revision restored."
          : "Newsletter draft saved.",
    });

  } catch {
    return result(
      {
        error:
          "Newsletter operation failed.",
      },
      500
    );
  }
}
