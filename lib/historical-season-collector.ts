
import {
  getAuthorizedYahooSeason,
} from "./yahoo-authorized-leagues";

import {
  extractHistoricalLeagues,
} from "./historical-league-discovery";

import type {
  HistoricalSeasonCollector,
} from "./historical-ingestion-loader";

import type {
  HistoricalSeasonSources,
} from "./historical-evidence-builder";

export type HistoricalCollectionOptions = {
  permissions: {
    personalRetrieval: boolean;
    historicalRetention: boolean;
    automaticImport: boolean;
  };

  request: (
    path: string
  ) => Promise<unknown>;

  maximumRequests: number;

  verifiedCutoffs:
    Readonly<Record<number, number>>;
};

export function createHistoricalSeasonCollector(
  options: HistoricalCollectionOptions
): HistoricalSeasonCollector {

  let requestsUsed = 0;

  function assertAuthorized() {
    if (
      options.permissions.personalRetrieval !== true ||
      options.permissions.historicalRetention !== true ||
      options.permissions.automaticImport !== true
    ) {
      throw new Error(
        "Historical collection is not authorized."
      );
    }
  }

  async function request(path: string) {
    assertAuthorized();

    if (
      requestsUsed >= options.maximumRequests
    ) {
      throw new Error(
        "Historical collection request budget exhausted."
      );
    }

    requestsUsed++;

    const payload =
      await options.request(path);

    if (
      payload === null ||
      typeof payload !== "object"
    ) {
      throw new Error(
        "Invalid historical response payload."
      );
    }

    return payload;
  }

  return async input => {

    assertAuthorized();

    if (
      !Number.isInteger(
        options.maximumRequests
      ) ||
      options.maximumRequests < 1
    ) {
      throw new Error(
        "Invalid historical request budget."
      );
    }

    const directory =
      getAuthorizedYahooSeason(
        input.season
      );

    if (
      !directory ||
      directory.leagueKey !== input.leagueKey ||
      directory.maximumWeek !== input.maximumWeek
    ) {
      throw new Error(
        "Historical collection directory mismatch."
      );
    }

    const throughWeek =
      options.verifiedCutoffs[input.season];

    if (
      !Number.isInteger(throughWeek) ||
      throughWeek < 1 ||
      throughWeek > directory.maximumWeek
    ) {
      throw new Error(
        "Verified historical cutoff is required."
      );
    }

    const base =
      `league/${directory.leagueKey}`;

    // Reserve enough capacity for the
    // complete collection before requesting.

    const upperBound =
      4 + throughWeek;

    if (
      requestsUsed + upperBound >
      options.maximumRequests
    ) {
      throw new Error(
        "Insufficient request budget for season."
      );
    }

    const metadata =
      await request(base);

    const candidates =
      extractHistoricalLeagues(
        metadata,
        input.season
      ).filter(
        league =>
          league.season === input.season &&
          league.key === directory.leagueKey
      );

    if (candidates.length !== 1) {
      throw new Error(
        "Historical league metadata mismatch."
      );
    }

    const league = candidates[0];

    if (
      throughWeek < league.startWeek ||
      throughWeek > league.endWeek
    ) {
      throw new Error(
        "Historical cutoff exceeds league boundaries."
      );
    }

    if (
      league.finished &&
      throughWeek !== league.endWeek
    ) {
      throw new Error(
        "Completed season requires final-week coverage."
      );
    }

    const settingsPayload =
      await request(`${base}/settings`);

    const teamsPayload =
      await request(`${base}/teams`);

    const standingsPayload =
      await request(`${base}/standings`);

    const scoreboardSources: {
      week: number;
      payload: unknown;
    }[] = [];

    for (
      let week = league.startWeek;
      week <= throughWeek;
      week++
    ) {
      const payload =
        await request(
          `${base}/scoreboard;week=${week}`
        );

      scoreboardSources.push({
        week,
        payload,
      });
    }

    const result: HistoricalSeasonSources = {
      league,

      throughWeek,

      settingsPayload,

      teamsPayload,

      standingsPayload,

      verifiedStandingsCutoff:
        throughWeek,

      // Reuse the scoreboard responses as
      // schedule evidence. Avoid requesting
      // the same weekly resource twice.

      scheduleSources:
        scoreboardSources,

      scoreboardSources,
    };

    return result;
  };
}
