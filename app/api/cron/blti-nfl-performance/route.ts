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

import {
  loadCompletedNflWeek,
} from "../../../../lib/blti-nfl-completed-week";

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

  const period =
    await loadCompletedNflWeek();

  if (period.status !== "ready") {
    const result = {
      status: "awaiting-completed-week",
      reason: period.reason,
      season: period.season,
      databaseWrites: 0,
      previousSnapshotPreserved: true,
      officialRulingsEnabled: false,
    };

    console.info(
      "[BLTI NFL Performance]",
      result
    );

    return NextResponse.json(
      result,
      { status: 503 }
    );
  }

  const result =
    await refreshBltiNflPerformance(
      period.season,
      period.throughWeek
    );

  const report = {
    ...result,
    automaticPeriodDiscovery: true,
    season: period.season,
    throughWeek: period.throughWeek,
    completedGames:
      period.completedGames,
    scheduledGames:
      period.scheduledGames,
    regularSeasonComplete:
      period.regularSeasonComplete,
    scheduleCoverageVerified: true,
    statisticsCoverageVerified: false,
    officialRulingsEnabled: false,
  };

  console.info(
    "[BLTI NFL Performance]",
    report
  );

  const success = [
    "completed",
    "not-due",
    "not-replaced",
  ].includes(result.status);

  return NextResponse.json(
    report,
    {
      status: success ? 200 : 503,
    }
  );
}