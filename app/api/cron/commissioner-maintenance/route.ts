
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  getCommissionerMaintenanceStatus,
} from "../../../../lib/commissioner-maintenance-service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 30;

function authorized(
  request: NextRequest
): boolean {
  const secret =
    process.env.CRON_SECRET;

  if (!secret) {
    return false;
  }

  const provided = Buffer.from(
    request.headers.get(
      "authorization"
    ) ?? ""
  );

  const expected = Buffer.from(
    `Bearer ${secret}`
  );

  return (
    provided.length === expected.length &&
    timingSafeEqual(provided, expected)
  );
}

export async function GET(
  request: NextRequest
) {
  const headers = {
    "Cache-Control":
      "no-store, max-age=0",
  };

  if (!authorized(request)) {
    return NextResponse.json(
      {
        status: "unauthorized",
      },
      {
        status: 401,
        headers,
      }
    );
  }

  return NextResponse.json(
    {
      status: "ok",

      checkedAt:
        new Date().toISOString(),

      ...getCommissionerMaintenanceStatus(),
    },
    {
      status: 200,
      headers,
    }
  );
}
