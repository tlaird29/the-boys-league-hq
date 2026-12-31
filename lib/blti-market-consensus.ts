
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


/**
 * Strict experimental market qualification.
 * Existing ranking consensus remains available.
 */
export type BltiQualifiedMarketEvidence =
  BltiMarketRanking & {
    normalizedValue: number;
    underlyingAsOf: string;
    marketDerived: boolean;
    independenceVerified: boolean;
    normalizationVerified: boolean;
    attributionVerified: boolean;
    quarterbacks: number;
    tightEndPremium: number;
  };

export function buildQualifiedBltiMarketConsensus(
  playerId: string,
  season: number,
  evidence: readonly BltiQualifiedMarketEvidence[],
  now = Date.now()
) {
  const candidates = evidence.filter(
    row => row.playerId === playerId
  );

  const providers = new Map<string, number>();
  const groups = new Map<string, number>();

  for (const row of candidates) {
    const provider = row.source.trim().toLowerCase();
    const group = row.independenceGroup.trim().toLowerCase();

    providers.set(
      provider,
      (providers.get(provider) ?? 0) + 1
    );

    groups.set(
      group,
      (groups.get(group) ?? 0) + 1
    );
  }

  const accepted = candidates.filter(row => {
    const age =
      (now - Date.parse(row.underlyingAsOf)) / 3600000;

    const captureAge =
      (now - Date.parse(row.capturedAt)) / 3600000;

    return (
      Number.isFinite(now) &&
      Number.isFinite(age) &&
      age >= 0 &&
      age <= 48 &&
      Number.isFinite(captureAge) &&
      captureAge >= 0 &&
      captureAge <= 48 &&
      row.source.trim().length > 0 &&
      row.independenceGroup.trim().length > 0 &&
      providers.get(row.source.trim().toLowerCase()) === 1 &&
      groups.get(row.independenceGroup.trim().toLowerCase()) === 1 &&
      row.season === season &&
      row.format === "redraft" &&
      row.leagueSize === 10 &&
      row.quarterbacks === 1 &&
      row.receptionPoints === 1 &&
      row.passingTouchdownPoints === 6 &&
      row.tightEndPremium === 0 &&
      row.identityVerified === true &&
      row.sourceAuthorized === true &&
      row.scoringCompatible === true &&
      row.marketDerived === true &&
      row.independenceVerified === true &&
      row.normalizationVerified === true &&
      row.attributionVerified === true &&
      Number.isInteger(row.rank) &&
      Number.isInteger(row.playerPoolSize) &&
      row.playerPoolSize >= 2 &&
      row.rank >= 1 &&
      row.rank <= row.playerPoolSize &&
      Number.isFinite(row.normalizedValue) &&
      row.normalizedValue >= 0 &&
      row.normalizedValue <= 100
    );
  });

  const ready = accepted.length >= 3;

  return {
    playerId,
    season,
    qualifiedSourceCount: accepted.length,
    requiredSourceCount: 3,
    qualifiedProviders: accepted.map(row => row.source),
    rejectedRecords: candidates.length - accepted.length,
    medianMarketGrade: ready
      ? roundBltiGrade(
          medianBltiNumber(
            accepted.map(row => row.normalizedValue)
          )
        )
      : null,
    status: ready
      ? "qualified-experimental" as const
      : "insufficient-qualified-sources" as const,
    aggregation: "median" as const,
    usedInGrade: false,
    officialRulingsEnabled: false,
  };
}

export function buildMarketQualificationStatus(
  statsGuyAvailable: boolean,
  supplementalAvailable: boolean,
  availability = { fantasyCalcAvailable: true, autoDraftersAvailable: true }
) {
  return {
    version: "4.4.0-experimental",
    requiredQualifiedSources: 3,
    qualifiedProviderCount: 0,
    qualifiedThreeSourceMatches: 0,
    aggregation: "median" as const,
    medianEngineImplemented: true,
    qualifiedProviderAdaptersConnected: false,
    medianAggregationActive: false,
    experimentalFallbackEnabled: true,
    marketConsensusVerified: false,
    officialRulingsEnabled: false,
    providers: [
      {
        provider: "FantasyCalc",
        status: availability.fantasyCalcAvailable ? "provisional" : "unavailable",
        countedAsQualified: false,
        reason: "Underlying freshness and full format unverified.",
      },
      {
        provider: "Stats Guy Fantasy",
        status: statsGuyAvailable
          ? "provisional"
          : "unavailable",
        countedAsQualified: false,
        reason: "Freshness, format and independence require verification.",
      },
      {
        provider: "TheTradeCalc",
        status: supplementalAvailable
          ? "supplemental"
          : "unavailable",
        countedAsQualified: false,
        reason: "Different league baseline and methodology.",
      },
      {
        provider: "AutoDrafters",
        status: availability.autoDraftersAvailable ? "independent-model" : "unavailable",
        countedAsQualified: false,
        reason: "Not a trade-derived market provider.",
      },
    ],
  };
}
