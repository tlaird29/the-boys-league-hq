import type {
  FantasyCalcMarketDataset,
} from "./fantasycalc-market-source";

import {
  evaluateMarketDataQuality,
} from "./trade-market-quality";

import {
  buildMarketIdentityMatches,
  buildNflPlayerIdentityIndex,
} from "./trade-player-identity";

import {
  buildNflPerformanceProfiles,
} from "./nflverse-performance";

import type {
  ExtendedNflPlayerWeek,
} from "./nflverse-performance";

import type {
  NflPosition,
} from "./nflverse-player-source";

export const BLTI_NORMALIZATION_POLICY = {
  version: "1.0-experimental",

  leagueSize: 10,

  format: "redraft",

  minimumValue: 0,

  maximumValue: 100,

  minimumRecordedGames: 3,

  minimumIdentityConfidence: 95,

  weights: {
    market: 0.40,
    recentProduction: 0.25,
    seasonProduction: 0.15,
    positionalScarcity: 0.10,
    workload: 0.05,
    consistency: 0.05,
  },

  replacementRanks: {
    QB: 12,
    RB: 30,
    WR: 30,
    TE: 12,
  },

  officialRulingsEnabled: false,

  historicalCalibrationVerified: false,

  automaticUpdatesEnabled: false,
} as const;

export type BltiComponentName =
  keyof typeof BLTI_NORMALIZATION_POLICY.weights;

export type BltiComponents = Record<
  BltiComponentName,
  number
>;

type PerformanceProfile =
  ReturnType<
    typeof buildNflPerformanceProfiles
  >["players"][number];

export type BltiPlayerValuation = {
  marketPlayerId: string;

  nflversePlayerId: string | null;

  playerName: string;

  position: NflPosition;

  team: string | null;

  season: number;

  throughWeek: number;

  marketValue: number;

  experimentalValue: number | null;

  officialValue: null;

  identityConfidence: number;

  recordedGames: number;

  components: BltiComponents | null;

  status:
    | "experimental"
    | "identity-unresolved"
    | "insufficient-performance"
    | "market-quality-failed";

  issues: string[];

  historicalCalibrationVerified: false;

  readyForOfficialValuation: false;
};

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function normalizeBltiValue(
  value: number,
  maximum: number
): number {
  if (
    !Number.isFinite(value) ||
    !Number.isFinite(maximum) ||
    maximum < 0
  ) {
    throw new Error(
      "Invalid BLTI normalization input."
    );
  }

  if (maximum === 0) {
    return 0;
  }

  return round(
    Math.max(
      0,
      Math.min(
        100,
        value / maximum * 100
      )
    )
  );
}

export function calculateBltiWeightedScore(
  components: BltiComponents
): number {
  const names = Object.keys(
    BLTI_NORMALIZATION_POLICY.weights
  ) as BltiComponentName[];

  let score = 0;

  for (const name of names) {
    const value = components[name];

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100
    ) {
      throw new Error(
        `Invalid BLTI component: ${name}`
      );
    }

    score +=
      value *
      BLTI_NORMALIZATION_POLICY.weights[name];
  }

  return round(score);
}

function maximum(
  values: readonly number[]
): number {
  return values.reduce(
    (highest, value) =>
      Math.max(highest, value),
    0
  );
}

function workload(
  player: PerformanceProfile
): number {
  if (player.position === "QB") {
    return Math.max(
      0,
      (
        player.recentPassingAttemptsPerGame ??
        0
      ) +
      (
        player.recentCarriesPerGame ??
        0
      )
    );
  }

  return Math.max(
    0,
    player.recentOpportunitiesPerGame ?? 0
  );
}

export function calculateBltiConsistency(
  average: number,
  deviation: number
): number {
  if (
    !Number.isFinite(average) ||
    !Number.isFinite(deviation) ||
    deviation < 0
  ) {
    throw new Error(
      "Invalid consistency inputs."
    );
  }

  if (average <= 0) {
    return 0;
  }

  return round(
    100 /
      (1 + deviation / average)
  );
}

export function calculateReplacementBaseline(
  production: readonly number[],
  replacementRank: number
): number | null {
  if (
    !Number.isInteger(replacementRank) ||
    replacementRank < 1 ||
    production.some(
      value => !Number.isFinite(value)
    )
  ) {
    throw new Error(
      "Invalid replacement baseline input."
    );
  }

  if (
    production.length < replacementRank
  ) {
    return null;
  }

  const sorted = [...production].sort(
    (a, b) => b - a
  );

  return Math.max(
    0,
    sorted[replacementRank - 1]
  );
}

export function buildBltiValuations(
  market: FantasyCalcMarketDataset,

  games: readonly ExtendedNflPlayerWeek[],

  season: number,

  throughWeek: number,

  now = new Date()
) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error(
      "Invalid BLTI calculation date."
    );
  }

  const quality =
    evaluateMarketDataQuality(
      market,
      now
    );

  const identityIndex =
    buildNflPlayerIdentityIndex(
      games,
      season,
      throughWeek
    );

  const identityResult =
    buildMarketIdentityMatches(
      market.players,
      identityIndex
    );

  const performance =
    buildNflPerformanceProfiles(
      games,
      season,
      throughWeek
    );

  const performanceById = new Map(
    performance.players.map(
      player => [
        player.playerId,
        player,
      ] as const
    )
  );

  const identityByMarketId = new Map(
    identityResult.matches.map(
      match => [
        match.marketPlayerId,
        match,
      ] as const
    )
  );

  const eligiblePerformance =
    performance.players.filter(
      player =>
        player.recordedGames >=
          BLTI_NORMALIZATION_POLICY
            .minimumRecordedGames &&
        player.seasonAverage !== null &&
        player.latestRecordedWeek >=
          throughWeek - 1
    );

  const positions: NflPosition[] = [
    "QB",
    "RB",
    "WR",
    "TE",
  ];

  const positionGroups = new Map(
    positions.map(
      position => [
        position,

        eligiblePerformance.filter(
          player =>
            player.position === position
        ),
      ] as const
    )
  );

  const replacementBaselines =
    new Map<NflPosition, number | null>();

  for (const position of positions) {
    const group =
      positionGroups.get(position) ?? [];

    replacementBaselines.set(
      position,

      calculateReplacementBaseline(
        group.map(
          player =>
            player.weightedRecentAverage
        ),

        BLTI_NORMALIZATION_POLICY
          .replacementRanks[position]
      )
    );
  }

  const maximumMarket = maximum(
    market.players.map(
      player => player.marketValue
    )
  );

  const maximumRecent = maximum(
    eligiblePerformance.map(
      player =>
        player.weightedRecentAverage
    )
  );

  const maximumSeason = maximum(
    eligiblePerformance.map(
      player =>
        player.seasonAverage ?? 0
    )
  );

  function replacementSurplus(
    player: PerformanceProfile
  ): number | null {
    const baseline =
      replacementBaselines.get(
        player.position
      );

    if (
      baseline === undefined ||
      baseline === null
    ) {
      return null;
    }

    return Math.max(
      0,
      player.weightedRecentAverage -
        baseline
    );
  }

  const maximumSurplus = maximum(
    eligiblePerformance.map(
      player =>
        replacementSurplus(player) ?? 0
    )
  );

  const players: BltiPlayerValuation[] =
    market.players.map(player => {
      const match =
        identityByMarketId.get(
          player.sourcePlayerId
        );

      const profile =
        match?.nflversePlayerId
          ? performanceById.get(
              match.nflversePlayerId
            )
          : undefined;

      const issues: string[] = [
        ...(match?.issues ?? []),
      ];

      const base: BltiPlayerValuation = {
        marketPlayerId:
          player.sourcePlayerId,

        nflversePlayerId:
          match?.nflversePlayerId ?? null,

        playerName:
          player.playerName,

        position:
          player.position,

        team:
          player.team,

        season,

        throughWeek,

        marketValue:
          player.marketValue,

        experimentalValue: null,

        officialValue: null,

        identityConfidence:
          match?.confidence ?? 0,

        recordedGames:
          profile?.recordedGames ?? 0,

        components: null,

        status: "identity-unresolved",

        issues,

        historicalCalibrationVerified:
          false,

        readyForOfficialValuation:
          false,
      };

      if (!quality.passed) {
        issues.push(
          ...quality.issues
        );

        return {
          ...base,

          status:
            "market-quality-failed",
        };
      }

      if (
        !match ||
        match.status !== "matched" ||
        match.confidence <
          BLTI_NORMALIZATION_POLICY
            .minimumIdentityConfidence
      ) {
        issues.push(
          "Player identity confidence is insufficient."
        );

        return base;
      }

      if (
        !profile ||
        profile.position !== player.position ||
        profile.recordedGames <
          BLTI_NORMALIZATION_POLICY
            .minimumRecordedGames ||
        profile.seasonAverage === null ||
        profile.latestRecordedWeek <
          throughWeek - 1
      ) {
        issues.push(
          "Recent performance coverage is insufficient."
        );

        return {
          ...base,

          status:
            "insufficient-performance",
        };
      }

      const surplus =
        replacementSurplus(profile);

      const positionGroup =
        positionGroups.get(
          profile.position
        ) ?? [];

      const maximumWorkload =
        maximum(
          positionGroup.map(workload)
        );

      if (
        surplus === null ||
        maximumMarket <= 0 ||
        maximumRecent <= 0 ||
        maximumSeason <= 0 ||
        maximumWorkload <= 0
      ) {
        issues.push(
          "Required normalization baseline is unavailable."
        );

        return {
          ...base,

          status:
            "insufficient-performance",
        };
      }

      const components: BltiComponents = {
        market:
          normalizeBltiValue(
            player.marketValue,
            maximumMarket
          ),

        recentProduction:
          normalizeBltiValue(
            profile.weightedRecentAverage,
            maximumRecent
          ),

        seasonProduction:
          normalizeBltiValue(
            profile.seasonAverage,
            maximumSeason
          ),

        positionalScarcity:
          normalizeBltiValue(
            surplus,
            maximumSurplus
          ),

        workload:
          normalizeBltiValue(
            workload(profile),
            maximumWorkload
          ),

        consistency:
          calculateBltiConsistency(
            profile.seasonAverage,

            profile.scoringStandardDeviation
          ),
      };

      issues.push(
        ...profile.issues,

        "Experimental formula has not been historically calibrated.",

        "External market access and retention authorization remain unverified.",

        "Player availability and future projections remain unverified."
      );

      return {
        ...base,

        components,

        experimentalValue:
          calculateBltiWeightedScore(
            components
          ),

        status: "experimental",
      };
    });

  players.sort(
    (a, b) =>
      (
        (b.experimentalValue ?? -1) -
        (a.experimentalValue ?? -1)
      ) ||
      a.playerName.localeCompare(
        b.playerName
      )
  );

  const valuedPlayers =
    players.filter(
      player =>
        player.experimentalValue !== null
    ).length;

  return {
    formulaVersion:
      BLTI_NORMALIZATION_POLICY.version,

    calculatedAt:
      now.toISOString(),

    marketRetrievedAt:
      market.retrievedAt,

    season,

    throughWeek,

    weights:
      BLTI_NORMALIZATION_POLICY.weights,

    replacementRanks:
      BLTI_NORMALIZATION_POLICY
        .replacementRanks,

    replacementBaselines: {
      QB:
        replacementBaselines.get("QB") ??
        null,

      RB:
        replacementBaselines.get("RB") ??
        null,

      WR:
        replacementBaselines.get("WR") ??
        null,

      TE:
        replacementBaselines.get("TE") ??
        null,
    },

    totalMarketPlayers:
      market.players.length,

    valuedPlayers,

    unresolvedPlayers:
      players.length - valuedPlayers,

    marketQualityPassed:
      quality.passed,

    identityMatchRate:
      identityResult.matchRate,

    players,

    historicalCalibrationVerified:
      false,

    sourceAccessAuthorized:
      false,

    retentionAuthorized:
      false,

    readyForOfficialValuation:
      false,

    officialRulingsEnabled:
      false,

    automaticUpdatesEnabled:
      false,

    databaseWrites: 0,
  };
}

export type BltiValuationDataset =
  ReturnType<typeof buildBltiValuations>;