import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  refreshBltiNflPerformance,
} from "../../../../lib/blti-nfl-performance-refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
    timingSafeEqual(expected, supplied)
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
      { status: 401 }
    );
  }

  const season = Number(
    process.env.BLTI_NFL_SEASON
  );

  const throughWeek = Number(
    process.env.BLTI_NFL_THROUGH_WEEK
  );

  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > (season === 2020 ? 17 : 18)
  ) {
    return NextResponse.json({
      status: "awaiting-period-configuration",
      databaseWrites: 0,
      officialRulingsEnabled: false,
    });
  }

  const result =
    await refreshBltiNflPerformance(
      season,
      throughWeek
    );

  console.info(
    "[BLTI NFL Performance]",
    result
  );

  const success = [
    "completed",
    "not-due",
    "not-replaced",
  ].includes(result.status);

  return NextResponse.json(
    result,
    {
      status: success ? 200 : 503,
    }
  );
}