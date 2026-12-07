
import {
  LEAGUE_START_YEAR,
} from "./league-managers";

import {
  getAuthorizedYahooSeason,
} from "./yahoo-authorized-leagues";

import {
  validateHistoricalSourceInput,
  type HistoricalSourceLoader,
} from "./historical-source-adapter";

import type {
  HistoricalProcessingInput,
} from "./historical-processing";

import type {
  HistoricalSeasonSources,
} from "./historical-evidence-builder";

export type HistoricalIngestionIdentityEvidence =
  Pick<
    HistoricalProcessingInput,
    | "verifiedLeagueIdentities"
    | "verifiedManagerIdentities"
    | "confirmedTeamAssignments"
  >;

export type HistoricalSeasonCollector = (
  request: {
    season: number;
    leagueKey: string;
    maximumWeek: number;
  }
) => Promise<HistoricalSeasonSources>;

export type HistoricalIngestionOptions = {
  permissions: {
    personalRetrieval: boolean;
    historicalRetention: boolean;
    automaticImport: boolean;
  };

  identities:
    HistoricalIngestionIdentityEvidence;

  collectSeason:
    HistoricalSeasonCollector;
};

export function createHistoricalIngestionLoader(
  options: HistoricalIngestionOptions
): HistoricalSourceLoader {

  return async throughSeason => {

    if (
      options.permissions.personalRetrieval !== true ||
      options.permissions.historicalRetention !== true ||
      options.permissions.automaticImport !== true
    ) {
      throw new Error(
        "Historical ingestion is not authorized."
      );
    }

    if (
      !Number.isInteger(throughSeason) ||
      throughSeason < LEAGUE_START_YEAR
    ) {
      throw new Error(
        "Invalid historical ingestion range."
      );
    }

    if (
      !getAuthorizedYahooSeason(throughSeason)
    ) {
      throw new Error(
        "Target season is not in the authorized directory."
      );
    }

    if (
      options.identities
        .verifiedLeagueIdentities.length === 0 ||
      options.identities
        .verifiedManagerIdentities.length === 0
    ) {
      throw new Error(
        "Verified historical identities are required."
      );
    }

    const directory = [];

    // Validate the entire requested range
    // before invoking the collection callback.

    for (
      let season = LEAGUE_START_YEAR;
      season <= throughSeason;
      season++
    ) {
      const league =
        getAuthorizedYahooSeason(season);

      if (!league) {
        throw new Error(
          `Missing authorized directory entry for ${season}.`
        );
      }

      directory.push(league);
    }

    const sources:
      HistoricalSeasonSources[] = [];

    // Sequential collection only.
    // No parallel season retrieval.

    for (const entry of directory) {

      const source =
        await options.collectSeason({
          season: entry.season,
          leagueKey: entry.leagueKey,
          maximumWeek: entry.maximumWeek,
        });

      if (
        source.league.season !== entry.season ||
        source.league.key !== entry.leagueKey
      ) {
        throw new Error(
          `Historical source identity mismatch for ${entry.season}.`
        );
      }

      if (
        !Number.isInteger(source.throughWeek) ||
        source.throughWeek <
          source.league.startWeek ||
        source.throughWeek >
          source.league.endWeek ||
        source.throughWeek >
          entry.maximumWeek
      ) {
        throw new Error(
          `Invalid historical week coverage for ${entry.season}.`
        );
      }

      if (
        entry.season < throughSeason &&
        source.league.finished !== true
      ) {
        throw new Error(
          `Previous season ${entry.season} is incomplete.`
        );
      }

      if (
        source.league.finished &&
        source.throughWeek !== source.league.endWeek
      ) {
        throw new Error(
          `Completed season ${entry.season} is missing final-week coverage.`
        );
      }

      const weeks = new Set<number>();

      for (
        const scoreboard of
        source.scoreboardSources
      ) {
        if (
          !Number.isInteger(scoreboard.week) ||
          scoreboard.week <
            source.league.startWeek ||
          scoreboard.week >
            source.throughWeek ||
          weeks.has(scoreboard.week)
        ) {
          throw new Error(
            `Invalid scoreboard coverage for ${entry.season}.`
          );
        }

        weeks.add(scoreboard.week);
      }

      for (
        let week = source.league.startWeek;
        week <= source.throughWeek;
        week++
      ) {
        if (!weeks.has(week)) {
          throw new Error(
            `Missing scoreboard for ${entry.season}, week ${week}.`
          );
        }
      }

      sources.push(source);
    }

    const input: HistoricalProcessingInput = {
      throughSeason,

      leagueCandidates:
        sources.map(source => source.league),

      verifiedLeagueIdentities:
        options.identities
          .verifiedLeagueIdentities,

      verifiedManagerIdentities:
        options.identities
          .verifiedManagerIdentities,

      confirmedTeamAssignments:
        options.identities
          .confirmedTeamAssignments,

      sources,
    };

    const issues =
      validateHistoricalSourceInput(
        input,
        throughSeason
      );

    if (issues.length > 0) {
      throw new Error(
        issues.join(" ")
      );
    }

    return input;
  };
}
