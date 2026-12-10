import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  refreshBltiValuationSnapshot,
} from "../../../../lib/blti-valuation-snapshot-refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorized(
  request: NextRequest
) {
  const secret =
    process.env.CRON_SECRET;

  if (!secret) return false;

  const expected = Buffer.from(
    `Bearer ${secret}`
  );

  const supplied = Buffer.from(
    request.headers.get(
      "authorization"
    ) ?? ""
  );

  return (
    expected.length === supplied.length &&
    timingSafeEqual(
      expected,
      supplied
    )
  );
}

export async function GET(
  request: NextRequest
) {
  if (!authorized(request)) {
    return NextResponse.json(
      {
        status: "unauthorized",
      },
      {
        status: 401,
      }
    );
  }

  const result =
    await refreshBltiValuationSnapshot();

  console.info(
    "[BLTI Valuation Refresh]",
    result
  );

  const success = [
    "completed",
    "not-replaced",
  ].includes(result.status);

  return NextResponse.json(
    result,
    {
      status: success ? 200 : 503,

      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}