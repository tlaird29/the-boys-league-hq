import "server-only";

import { commissioner } from "./server-auth";

import {
  assertPrivateYahooRetrieval,
} from "./yahoo-authorized-leagues";

import {
  createPrivateYahooScoreboardSession,
} from "./yahoo-private-scoreboard";

import {
  calculateLiveStatistics,
  LIVE_STATISTICS_POLICY,
  type LiveWeekResult,
} from "./yahoo-live-statistics";

export async function retrieveLiveSeasonStatistics(
  leagueKey: string,
  startWeek: number,
  endWeek: number
) {
  const user = await commissioner();

  if (!user) {
    throw new Error(
      "Commissioner authentication required."
    );
  }

  const league = assertPrivateYahooRetrieval(
    leagueKey,
    startWeek
  );

  assertPrivateYahooRetrieval(
    leagueKey,
    endWeek
  );

  if (endWeek < startWeek) {
    throw new Error(
      "The ending week must not precede " +
      "the starting week."
    );
  }

  const requestedCount =
    endWeek - startWeek + 1;

  if (
    requestedCount >
    LIVE_STATISTICS_POLICY.maximumWeeksPerRequest
  ) {
    throw new Error(
      "Select no more than three " +
      "consecutive weeks per request."
    );
  }

  const requestedWeeks = Array.from(
    { length: requestedCount },
    (_, index) => startWeek + index
  );

  const results: LiveWeekResult[] = [];
  const retrievalIssues: string[] = [];
  const attemptedWeeks: number[] = [];

  const session =
    await createPrivateYahooScoreboardSession(
      leagueKey,
      requestedWeeks
    );

  try {
    for (const week of requestedWeeks) {
      attemptedWeeks.push(week);

      try {
        const scoreboard =
          await session.retrieveWeek(week);

        if (
          scoreboard.leagueKey !== leagueKey ||
          scoreboard.season !== league.season ||
          scoreboard.week !== week
        ) {
          throw new Error(
            "Retrieved scoreboard identity mismatch."
          );
        }

        results.push({
          week,
          scoringFinal:
            scoreboard.scoringFinal,
          games: scoreboard.games,
        });
      } catch {
        retrievalIssues.push(
          `Week ${week}: retrieval failed. ` +
          "Remaining requests were stopped."
        );

        break;
      }
    }
  } finally {
    session.close();
  }

  const requestStatus = session.status();

  const statistics =
    calculateLiveStatistics(results);

  const unverifiedWeeks =
    requestedWeeks.filter(
      week =>
        !statistics.verifiedWeeks.includes(week)
    );

  return {
    leagueKey,
    season: league.season,
    leagueName: league.name,

    retrievedAt: new Date().toISOString(),

    requestedWeeks,
    attemptedWeeks,
    unverifiedWeeks,
    retrievalIssues,

    coverageComplete:
      unverifiedWeeks.length === 0,

    statistics,

    retrievalEfficiency: {
      fantasyApiRequests:
        requestStatus.requestCount,

      previousMaximumRequests:
        requestedCount * 2,

      optimizedMaximumRequests:
        requestedCount + 1,

      metadataRequests: 1,

      requestsAvoidedComparedWithPreviousMaximum:
        requestedCount * 2 -
        requestStatus.requestCount,

      sequentialRetrieval: true,
      automaticRetries: false,
      persistentCache: false,
      sessionClosed:
        requestStatus.closed,
    },

    restrictions: {
      commissionerOnly: true,
      historicalRetention: false,
      calculatedStatisticsRetention: false,
      leaguePublication: false,
      aiProcessing: false,
      automaticImport: false,
    },
  };
}