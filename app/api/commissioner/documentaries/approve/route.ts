import "server-only";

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
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "../../../../../lib/season-video-final-review";

import {
  approveSeasonVideo,
  getSeasonVideoApprovalRevision,
  getSeasonVideoServiceReadiness,
} from "../../../../../lib/season-video-review-service";

export const runtime =
  "nodejs";

export const dynamic =
  "force-dynamic";

export const maxDuration = 30;

const HEADERS = {
  "Cache-Control":
    "private, no-store, max-age=0",

  "X-Content-Type-Options":
    "nosniff",

  "X-Robots-Tag":
    "noindex, nofollow",
};

function respond(
  body: unknown,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: HEADERS,
  });
}

async function verifiedCommissioner() {
  const user =
    await commissioner();

  const expectedId =
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim();

  if (
    !user ||
    !expectedId ||
    user.id !== expectedId
  ) {
    return null;
  }

  return user;
}

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function parseIdentity(
  value: unknown
): SeasonVideoIdentity | null {

  if (!isObject(value)) {
    return null;
  }

  if (
    typeof value.season !== "number" ||
    typeof value.revision !== "number" ||
    typeof value.sourceFingerprint !== "string" ||
    typeof value.videoFingerprint !== "string"
  ) {
    return null;
  }

  const identity: SeasonVideoIdentity = {
    season: value.season,

    revision: value.revision,

    sourceFingerprint:
      value.sourceFingerprint,

    videoFingerprint:
      value.videoFingerprint,
  };

  if (
    !Number.isSafeInteger(
      identity.revision
    ) ||
    identity.revision > 2147483647 ||
    !validSeasonVideoIdentity(identity)
  ) {
    return null;
  }

  return identity;
}

export async function GET() {
  try {
    const user =
      await verifiedCommissioner();

    if (!user) {
      return respond(
        {
          ok: false,
          error: "Unauthorized.",
        },
        401
      );
    }

    return respond({
      ok: true,

      ...getSeasonVideoServiceReadiness(),

      commissionerOnly: true,

      finalVideoApprovalRequired: true,

      separateScriptApprovalRequired: false,

      automaticPublicationEnabled: false,
    });

  } catch {
    return respond(
      {
        ok: false,

        error:
          "Documentary approval status unavailable.",
      },
      500
    );
  }
}

export async function POST(
  request: NextRequest
) {
  try {
    const user =
      await verifiedCommissioner();

    if (!user) {
      return respond(
        {
          ok: false,
          error: "Unauthorized.",
        },
        401
      );
    }

    if (
      request.headers.get("origin") !==
        request.nextUrl.origin ||
      request.headers.get(
        "sec-fetch-site"
      ) === "cross-site"
    ) {
      return respond(
        {
          ok: false,

          error:
            "Invalid request origin.",
        },
        403
      );
    }

    const contentType =
      request.headers.get(
        "content-type"
      ) ?? "";

    if (
      contentType
        .split(";")[0]
        .trim()
        .toLowerCase() !==
          "application/json"
    ) {
      return respond(
        {
          ok: false,

          error:
            "JSON request required.",
        },
        415
      );
    }

    const readiness =
      getSeasonVideoServiceReadiness();

    if (!readiness.approvalEnabled) {
      return respond(
        {
          ok: false,

          status: "blocked",

          blockers:
            readiness.blockers,

          published: false,
        },
        409
      );
    }

    let body: unknown;

    try {
      const raw =
        await request.text();

      if (raw.length > 8000) {
        return respond(
          {
            ok: false,

            error:
              "Request too large.",
          },
          413
        );
      }

      body = JSON.parse(raw);

    } catch {
      return respond(
        {
          ok: false,

          error:
            "Invalid JSON request.",
        },
        400
      );
    }

    if (!isObject(body)) {
      return respond(
        {
          ok: false,

          error:
            "Invalid approval request.",
        },
        400
      );
    }

    const identity =
      parseIdentity(body.identity);

    if (
      !identity ||
      body.reviewed !== true ||
      body.action !== "approve" ||
      typeof body.approvalRevision !== "string" ||
      body.approvalRevision !==
        getSeasonVideoApprovalRevision(
          identity
        )
    ) {
      return respond(
        {
          ok: false,

          error:
            "Confirm review of the exact current video revision.",
        },
        400
      );
    }

    const result =
      await approveSeasonVideo(
        db(),
        {
          identity,

          commissionerId:
            user.id,

          commissionerAuthenticated:
            true,
        }
      );

    if (
      result.status === "approved" ||
      result.status ===
        "already-approved"
    ) {
      return respond({
        ok: true,
        ...result,

        message:
          "Video approval recorded. Publication remains separately controlled.",
      });
    }

    if (
      result.status ===
        "reconciliation-required"
    ) {
      return respond(
        {
          ok: false,
          ...result,

          error:
            "Approval could not be confirmed. Check the current revision before retrying.",
        },
        503
      );
    }

    return respond(
      {
        ok: false,
        ...result,

        error:
          "Video approval unavailable or revision no longer current.",
      },
      409
    );

  } catch {
    console.error(
      "Season video approval endpoint failed."
    );

    return respond(
      {
        ok: false,

        error:
          "Documentary approval could not be completed.",
      },
      500
    );
  }
}