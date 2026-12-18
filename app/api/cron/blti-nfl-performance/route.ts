import { timingSafeEqual } from "node:crypto";

import {
  refreshBltiNflPerformance,
} from "../../../../lib/blti-nfl-performance-refresh";

import {
  loadCompletedNflWeek,
} from "../../../../lib/blti-nfl-completed-week";

import {
  runIndependentBltiCron,
  unauthorizedIndependentCron,
} from "../../../../lib/blti-independent-cron";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 120;

function authorized(
  request: Request
): boolean {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return false;
  }

  const expected = Buffer.from(
    `Bearer ${secret}`,
    "utf8"
  );

  const supplied = Buffer.from(
    request.headers.get("authorization") ?? "",
    "utf8"
  );

  return (
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied)
  );
}

export async function GET(
  request: Request
) {
  if (!authorized(request)) {
    return unauthorizedIndependentCron();
  }

  return runIndependentBltiCron(
    "nfl-performance",

    async () => {
      const period =
        await loadCompletedNflWeek();

      if (period.status !== "ready") {
        return {
          status: "unavailable",

          reason: period.reason,

          season: period.season,

          databaseWrites: 0,

          automaticPeriodDiscovery: true,

          scheduleCoverageVerified: false,

          statisticsCoverageVerified: false,

          previousSnapshotPreserved: true,

          officialRulingsEnabled: false,
        };
      }

      const result =
        await refreshBltiNflPerformance(
          period.season,
          period.throughWeek
        );

      return {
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
    }
  );
}