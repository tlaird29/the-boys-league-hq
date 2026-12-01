import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  getScheduledPostseasonStatus,
} from "../../../../lib/postseason-processing";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 60;

const RESPONSE_HEADERS = {
  "Cache-Control":
    "no-store, max-age=0",
};

function authorized(
  authorization: string | null,
  secret: string | undefined
): boolean {
  if (!secret || !authorization) {
    return false;
  }

  const expected = Buffer.from(
    `Bearer ${secret}`,
    "utf8"
  );

  const supplied = Buffer.from(
    authorization,
    "utf8"
  );

  if (
    expected.length !== supplied.length
  ) {
    return false;
  }

  return timingSafeEqual(
    expected,
    supplied
  );
}

export async function GET(
  request: NextRequest
) {
  const secret =
    process.env.CRON_SECRET;

  if (
    !authorized(
      request.headers.get(
        "authorization"
      ),
      secret
    )
  ) {
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,

        headers: RESPONSE_HEADERS,
      }
    );
  }

  try {
    const status =
      getScheduledPostseasonStatus();

    return NextResponse.json(
      {
        job: "season-finale",

        executionMode:
          "readiness-check-only",

        ...status,
      },
      {
        status: 200,

        headers: RESPONSE_HEADERS,
      }
    );

  } catch {
    console.error(
      "Postseason readiness check failed."
    );

    return NextResponse.json(
      {
        error:
          "Postseason readiness check failed.",
      },
      {
        status: 500,

        headers: RESPONSE_HEADERS,
      }
    );
  }
}