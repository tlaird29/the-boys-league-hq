
import {
  LEAGUE_START_YEAR,
} from "./league-managers";

import type {
  HistoricalProcessingInput,
} from "./historical-processing";

export type HistoricalSourcePermissions = {
  personalRetrieval: boolean;
  historicalRetention: boolean;
};

export type HistoricalSourceLoader = (
  throughSeason: number
) => Promise<HistoricalProcessingInput>;

export type HistoricalSourceResult =
  | {
      status: "loaded";
      input: HistoricalProcessingInput;
      issues: string[];
    }
  | {
      status:
        | "authorization-required"
        | "source-unavailable"
        | "needs-review";

      input: null;
      issues: string[];
    };

export function validateHistoricalSourceInput(
  input: HistoricalProcessingInput,
  throughSeason: number
): string[] {
  const issues: string[] = [];

  if (
    !Number.isInteger(throughSeason) ||
    throughSeason < LEAGUE_START_YEAR
  ) {
    return ["Invalid historical target season."];
  }

  if (input.throughSeason !== throughSeason) {
    issues.push(
      "Source target season does not match requested season."
    );
  }

  const seenSeasons = new Set<number>();
  const seenLeagueKeys = new Set<string>();

  for (const source of input.sources) {
    const season = source.league.season;
    const leagueKey = source.league.key;

    if (
      !Number.isInteger(season) ||
      season < LEAGUE_START_YEAR ||
      season > throughSeason
    ) {
      issues.push(
        `Unexpected historical source season: ${season}.`
      );
      continue;
    }

    if (seenSeasons.has(season)) {
      issues.push(
        `Duplicate historical source for ${season}.`
      );
    }

    seenSeasons.add(season);

    if (
      typeof leagueKey !== "string" ||
      leagueKey.trim().length === 0
    ) {
      issues.push(
        `Missing league key for ${season}.`
      );
    } else {
      if (seenLeagueKeys.has(leagueKey)) {
        issues.push(
          `Duplicate historical league key for ${season}.`
        );
      }

      seenLeagueKeys.add(leagueKey);
    }

    if (
      season < throughSeason &&
      source.league.finished !== true
    ) {
      issues.push(
        `Previous season ${season} is not complete.`
      );
    }

    const matchingCandidates =
      input.leagueCandidates.filter(
        candidate =>
          candidate.season === season &&
          candidate.key === leagueKey
      );

    if (matchingCandidates.length !== 1) {
      issues.push(
        `Historical league candidate mismatch for ${season}.`
      );
    }
  }

  for (
    let season = LEAGUE_START_YEAR;
    season <= throughSeason;
    season++
  ) {
    if (!seenSeasons.has(season)) {
      issues.push(
        `Missing historical source for ${season}.`
      );
    }
  }

  if (input.verifiedLeagueIdentities.length === 0) {
    issues.push(
      "Verified league identities are unavailable."
    );
  }

  if (input.verifiedManagerIdentities.length === 0) {
    issues.push(
      "Verified manager identities are unavailable."
    );
  }

  return [...new Set(issues)];
}

export async function loadHistoricalSource(
  options: {
    throughSeason: number;
    permissions: HistoricalSourcePermissions;
    loader?: HistoricalSourceLoader;
  }
): Promise<HistoricalSourceResult> {

  if (
    options.permissions.personalRetrieval !== true ||
    options.permissions.historicalRetention !== true
  ) {
    return {
      status: "authorization-required",
      input: null,
      issues: [
        "Historical source access is not authorized.",
      ],
    };
  }

  if (
    !Number.isInteger(options.throughSeason) ||
    options.throughSeason < LEAGUE_START_YEAR
  ) {
    return {
      status: "needs-review",
      input: null,
      issues: [
        "Invalid historical target season.",
      ],
    };
  }

  if (!options.loader) {
    return {
      status: "source-unavailable",
      input: null,
      issues: [
        "Production historical source loader is not configured.",
      ],
    };
  }

  try {
    const input =
      await options.loader(options.throughSeason);

    const issues =
      validateHistoricalSourceInput(
        input,
        options.throughSeason
      );

    if (issues.length > 0) {
      return {
        status: "needs-review",
        input: null,
        issues,
      };
    }

    return {
      status: "loaded",
      input,
      issues: [],
    };

  } catch {
    return {
      status: "source-unavailable",
      input: null,
      issues: [
        "Historical source retrieval could not be completed.",
      ],
    };
  }
}
