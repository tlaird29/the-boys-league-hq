
import {

  BLTI_ABSOLUTE_POLICY,

  roundBltiGrade,

} from "./blti-absolute-policy";

export type BltiMarketRanking = {

  source: string;

  independenceGroup: string;

  playerId: string;

  season: number;

  rank: number;

  playerPoolSize: number;

  capturedAt: string;

  identityVerified: boolean;

  sourceAuthorized: boolean;

  scoringCompatible: boolean;

  format: "redraft";

  leagueSize: number;

  receptionPoints: number;

  passingTouchdownPoints: number;
};

export type BltiMarketConsensus = {

  playerId: string;

  season: number;

  medianRank: number | null;

  medianPercentile: number | null;

  sourceCount: number;

  sources: string[];

  rankSpread: number | null;

  freshness:

    | "fresh"

    | "fallback"

    | "unavailable";

  confidence:

    | "corroborated"

    | "limited"

    | "unavailable";

  rejectedRecords: number;
};

export function medianBltiNumber(

  values: readonly number[]

): number {

  if (

    values.length === 0 ||

    values.some(
      value => !Number.isFinite(value)
    )

  ) {

    throw new Error(
      "Invalid median input."
    );
  }

  const sorted =
    [...values].sort((a, b) => a - b);

  const middle =
    Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0

    ? (
        sorted[middle - 1] +
        sorted[middle]
      ) / 2

    : sorted[middle];
}

export function buildBltiMarketConsensus(

  playerId: string,

  season: number,

  rankings: readonly BltiMarketRanking[],

  now = Date.now()

): BltiMarketConsensus {

  let rejectedRecords = 0;

  const groups = new Map<

    string,

    BltiMarketRanking[]

  >();

  for (const row of rankings) {

    if (row.playerId !== playerId) {

      continue;
    }

    const capturedAt =
      Date.parse(row.capturedAt);

    const ageHours =
      (now - capturedAt) / 3600000;

    if (

      !Number.isFinite(now) ||

      !row.source.trim() ||

      !row.independenceGroup.trim() ||

      row.season !== season ||

      !row.identityVerified ||

      !row.sourceAuthorized ||

      !row.scoringCompatible ||

      row.format !== "redraft" ||

      row.leagueSize !== 10 ||

      row.receptionPoints !== 1 ||

      row.passingTouchdownPoints !== 6 ||

      !Number.isInteger(row.rank) ||

      !Number.isInteger(
        row.playerPoolSize
      ) ||

      row.playerPoolSize < 2 ||

      row.rank < 1 ||

      row.rank > row.playerPoolSize ||

      !Number.isFinite(capturedAt) ||

      ageHours < 0 ||

      ageHours >

        BLTI_ABSOLUTE_POLICY
          .maximumFallbackAgeHours

    ) {

      rejectedRecords++;

      continue;
    }

    const existing =
      groups.get(
        row.independenceGroup
      ) ?? [];

    existing.push(row);

    groups.set(

      row.independenceGroup,

      existing
    );
  }

  const selected:
    BltiMarketRanking[] = [];

  for (const records of groups.values()) {

    const newest = Math.max(

      ...records.map(
        row => Date.parse(row.capturedAt)
      )
    );

    const current = records.filter(

      row =>
        Date.parse(row.capturedAt) ===
          newest
    );

    if (

      current.some(

        row =>

          row.rank !== current[0].rank ||

          row.playerPoolSize !==
            current[0].playerPoolSize
      )

    ) {

      rejectedRecords +=
        current.length;

      continue;
    }

    selected.push(current[0]);
  }

  const fresh = selected.filter(

    row =>

      (now - Date.parse(row.capturedAt))
        / 3600000 <=

      BLTI_ABSOLUTE_POLICY
        .maximumMarketAgeHours
  );

  const eligible =

    fresh.length > 0
      ? fresh
      : selected;

  if (eligible.length === 0) {

    return {

      playerId,

      season,

      medianRank: null,

      medianPercentile: null,

      sourceCount: 0,

      sources: [],

      rankSpread: null,

      freshness: "unavailable",

      confidence: "unavailable",

      rejectedRecords,
    };
  }

  const ranks =
    eligible.map(row => row.rank);

  const percentiles =
    eligible.map(

      row =>

        100 *

        (
          1 -

          (row.rank - 1) /

          (row.playerPoolSize - 1)
        )
    );

  return {

    playerId,

    season,

    medianRank:

      roundBltiGrade(
        medianBltiNumber(ranks)
      ),

    medianPercentile:

      roundBltiGrade(
        medianBltiNumber(percentiles)
      ),

    sourceCount:
      eligible.length,

    sources:

      eligible.map(
        row => row.source
      ).sort(),

    rankSpread:

      Math.max(...ranks) -
      Math.min(...ranks),

    freshness:

      fresh.length > 0
        ? "fresh"
        : "fallback",

    confidence:

      eligible.length >=

        BLTI_ABSOLUTE_POLICY
          .minimumMarketSources

        ? "corroborated"

        : "limited",

    rejectedRecords,
  };
}
