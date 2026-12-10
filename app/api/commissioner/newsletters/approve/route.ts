
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  commissioner,
} from "../../../../../lib/server-auth";

import {
  db,
} from "../../../../../lib/yahoo";

import {
  getNewsletterAuthorization,
} from "../../../../../lib/newsletter-authorization";

import {
  approveAndPublishNewsletter,
} from "../../../../../lib/newsletter-approval-service";

import {
  validNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "../../../../../lib/newsletter-delivery-identity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function respond(
  status: number,
  data: Record<string, unknown>
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export async function POST(
  request: NextRequest
) {

  const user =
    await commissioner();

  if (!user) {
    return respond(403, {
      error: "Commissioner only.",
      published: false,
    });
  }

  if (
    request.headers.get("origin")
      !== request.nextUrl.origin ||
    request.headers.get("sec-fetch-site")
      === "cross-site"
  ) {
    return respond(403, {
      error: "Invalid request origin.",
      published: false,
    });
  }

  const authorization =
    getNewsletterAuthorization();

  if (
    !authorization.publicationAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorization.publicationEnabled ||
    process.env.NEWSLETTER_VERIFIED_DELIVERY
      !== "enabled" ||
    process.env.NEWSLETTER_VERIFIED_PUBLICATION
      !== "enabled"
  ) {
    return respond(403, {
      error:
        "Newsletter publication is not activated.",
      published: false,
      approvalRecorded: false,
    });
  }

  const contentType =
    request.headers.get("content-type") ?? "";

  if (
    !contentType
      .toLowerCase()
      .includes("application/json")
  ) {
    return respond(415, {
      error: "JSON content required.",
      published: false,
    });
  }

  let body: Record<string, unknown>;

  try {

    const raw = await request.text();

    if (
      Buffer.byteLength(raw, "utf8") > 4096
    ) {
      return respond(413, {
        error: "Request too large.",
        published: false,
      });
    }

    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return respond(400, {
        error: "Invalid request.",
        published: false,
      });
    }

    body = parsed;

  } catch {
    return respond(400, {
      error: "Invalid JSON.",
      published: false,
    });
  }

  if (
    body.confirmApproval !== true ||
    typeof body.year !== "number" ||
    typeof body.week !== "number" ||
    typeof body.draftId !== "string" ||
    typeof body.revision !== "string"
  ) {
    return respond(400, {
      error:
        "Explicit approval of a saved revision is required.",
      published: false,
    });
  }

  const identity: NewsletterDeliveryIdentity = {
    year: body.year,
    week: body.week,
    draftId: body.draftId,
    revision: body.revision,
  };

  if (
    !validNewsletterDeliveryIdentity(
      identity
    )
  ) {
    return respond(400, {
      error: "Invalid newsletter revision.",
      published: false,
    });
  }

  try {

    const result =
      await approveAndPublishNewsletter(
        db(),
        {
          identity,
          commissionerId: user.id,
          commissionerAuthenticated: true,
        }
      );

    switch (result.status) {

      case "published":
        return respond(200, {
          ...result,
          message:
            "Newsletter approved and published.",
        });

      case "approved-not-published":
        return respond(409, {
          ...result,
          message:
            "Approval recorded, but publication did not complete. Review the publication status before retrying.",
        });

      case "conflict":
        return respond(409, {
          ...result,
          error:
            "The saved edition has changed. Reload before approving.",
        });

      case "ineligible":
        return respond(409, {
          ...result,
          error:
            "The edition has not satisfied all verification and delivery requirements.",
        });

      case "not-found":
        return respond(404, {
          ...result,
          error: "Saved newsletter not found.",
        });

      case "invalid":
        return respond(400, {
          ...result,
          error: "Invalid approval request.",
        });

      case "blocked":
        return respond(403, {
          ...result,
          error: "Approval is disabled.",
        });

      case "uncertain":
        return respond(503, {
          ...result,
          error:
            "Approval or publication outcome is uncertain. Verify the saved status before retrying.",
        });

      default:
        return respond(503, {
          ...result,
          error:
            "Newsletter approval could not complete.",
        });
    }

  } catch {
    return respond(503, {
      error:
        "Newsletter approval service unavailable.",
      published: false,
    });
  }
}
