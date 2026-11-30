import {
  createHash,
} from "node:crypto";

import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "./blti-normalization";

import type {
  BltiValuationDataset,
  BltiComponents,
} from "./blti-normalization";

export const BLTI_STORAGE_POLICY = {
  version: "1.0.0",

  tables: {
    players:
      "blti_players",

    identifiers:
      "blti_player_identifiers",

    runs:
      "blti_valuation_runs",

    snapshots:
      "blti_valuation_snapshots",
  },

  maximumMarketAgeHours: 48,

  minimumIdentityConfidence: 95,

  minimumRecordedGames: 3,

  requireSourceAuthorization: true,

  requireRetentionAuthorization: true,

  automaticWritesEnabled: false,

  officialRulingsEnabled: false,
} as const;

export type BltiStorageAuthorization = {
  sourceAccessAuthorized: boolean;

  retentionAuthorized: boolean;

  authorizationEvidence: string | null;
};

export type BltiStorageDataset = Omit<
  BltiValuationDataset,

  | "sourceAccessAuthorized"
  | "retentionAuthorized"
> & {
  sourceAccessAuthorized: boolean;

  retentionAuthorized: boolean;
};

export type BltiStoragePlayer = {
  nflverse_player_id: string;

  player_name: string;

  position:
    | "QB"
    | "RB"
    | "WR"
    | "TE";

  last_recorded_team: string | null;

  identity_verified: false;

  source_access_authorized: true;

  retention_authorized: true;
};

export type BltiStorageIdentifier = {
  nflversePlayerId: string;

  provider: "fantasycalc";

  provider_player_id: string;

  identity_confidence: number;

  identity_verified: false;

  source_access_authorized: true;

  retention_authorized: true;
};

export type BltiStorageSnapshot = {
  nflversePlayerId: string;

  experimental_value: number;

  official_value: null;

  market_score: number;

  recent_production_score: number;

  season_production_score: number;

  positional_scarcity_score: number;

  workload_score: number;

  consistency_score: number;

  identity_confidence: number;

  recorded_games: number;

  issues: string[];

  ready_for_official_valuation: false;
};

export type BltiStorageRun = {
  run_key: string;

  formula_version: string;

  season: number;

  through_week: number;

  calculated_at: string;

  market_retrieved_at: string;

  total_market_players: number;

  valued_players: number;

  unresolved_players: number;

  identity_match_rate: number;

  market_quality_passed: true;

  source_access_authorized: true;

  retention_authorized: true;

  authorization_evidence: string;

  historical_calibration_verified: false;

  official_rulings_enabled: false;

  weights:
    typeof BLTI_NORMALIZATION_POLICY.weights;

  replacement_baselines:
    BltiValuationDataset["replacementBaselines"];

  status: "pending";
};

function validScore(
  value: number
) {
  return (
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

export function createBltiStorageRunKey(
  dataset: BltiStorageDataset
): string {
  const identities =
    dataset.players
      .map(player => ({
        marketPlayerId:
          player.marketPlayerId,

        nflversePlayerId:
          player.nflversePlayerId,

        playerName:
          player.playerName,

        position:
          player.position,

        team:
          player.team,

        experimentalValue:
          player.experimentalValue,

        identityConfidence:
          player.identityConfidence,

        recordedGames:
          player.recordedGames,

        components:
          player.components,
      }))
      .sort(
        (a, b) =>
          a.marketPlayerId.localeCompare(
            b.marketPlayerId
          )
      );

  const fingerprint = JSON.stringify({
    formulaVersion:
      dataset.formulaVersion,

    season:
      dataset.season,

    throughWeek:
      dataset.throughWeek,

    marketRetrievedAt:
      dataset.marketRetrievedAt,

    weights:
      dataset.weights,

    replacementBaselines:
      dataset.replacementBaselines,

    players:
      identities,
  });

  return createHash("sha256")
    .update(fingerprint)
    .digest("hex");
}

export function evaluateBltiStorageEligibility(
  dataset: BltiStorageDataset,

  authorization: BltiStorageAuthorization,

  now = new Date()
) {
  const issues: string[] = [];

  const nowTime =
    now.getTime();

  const calculatedTime =
    Date.parse(
      dataset.calculatedAt
    );

  const marketTime =
    Date.parse(
      dataset.marketRetrievedAt
    );

  if (
    !Number.isFinite(nowTime) ||
    !Number.isFinite(calculatedTime) ||
    !Number.isFinite(marketTime)
  ) {
    issues.push(
      "Invalid valuation timestamps."
    );
  } else {
    if (
      marketTime > calculatedTime ||
      calculatedTime > nowTime
    ) {
      issues.push(
        "Invalid valuation timestamp ordering."
      );
    }

    const marketAge =
      (nowTime - marketTime) /
      3600000;

    if (
      marketAge >
      BLTI_STORAGE_POLICY
        .maximumMarketAgeHours
    ) {
      issues.push(
        "Market valuation data is outdated."
      );
    }
  }

  if (
    !dataset.sourceAccessAuthorized ||
    !authorization.sourceAccessAuthorized
  ) {
    issues.push(
      "Source access authorization is unverified."
    );
  }

  if (
    !dataset.retentionAuthorized ||
    !authorization.retentionAuthorized
  ) {
    issues.push(
      "Historical retention authorization is unverified."
    );
  }

  if (
    !authorization.authorizationEvidence
      ?.trim()
  ) {
    issues.push(
      "Authorization evidence is unavailable."
    );
  }

  if (!dataset.marketQualityPassed) {
    issues.push(
      "Market quality requirements failed."
    );
  }

  if (
    dataset.formulaVersion !==
    BLTI_NORMALIZATION_POLICY.version
  ) {
    issues.push(
      "Unsupported BLTI formula version."
    );
  }

  if (
    !Number.isInteger(dataset.season) ||
    dataset.season < 2020 ||
    dataset.season > 2100 ||
    !Number.isInteger(dataset.throughWeek) ||
    dataset.throughWeek < 1 ||
    dataset.throughWeek >
      (dataset.season === 2020 ? 17 : 18)
  ) {
    issues.push(
      "Invalid NFL season or week."
    );
  }

  if (
    !validScore(
      dataset.identityMatchRate
    )
  ) {
    issues.push(
      "Invalid identity matching rate."
    );
  }

  const componentNames =
    Object.keys(
      BLTI_NORMALIZATION_POLICY.weights
    ) as (keyof BltiComponents)[];

  for (const name of componentNames) {
    if (
      dataset.weights[name] !==
      BLTI_NORMALIZATION_POLICY.weights[name]
    ) {
      issues.push(
        `Unexpected formula weight: ${name}.`
      );
    }
  }

  const valuedPlayers =
    dataset.players.filter(
      player =>
        player.experimentalValue !== null
    );

  if (
    dataset.totalMarketPlayers !==
      dataset.players.length ||
    dataset.valuedPlayers !==
      valuedPlayers.length ||
    dataset.unresolvedPlayers !==
      dataset.players.length -
      valuedPlayers.length
  ) {
    issues.push(
      "Inconsistent valuation dataset counts."
    );
  }

  if (valuedPlayers.length === 0) {
    issues.push(
      "No eligible experimental valuations."
    );
  }

  const marketIds =
    new Set<string>();

  const nflIds =
    new Set<string>();

  for (const player of dataset.players) {
    if (
      !player.marketPlayerId.trim() ||
      marketIds.has(
        player.marketPlayerId
      )
    ) {
      issues.push(
        "Invalid or duplicate market player identifier."
      );
    }

    marketIds.add(
      player.marketPlayerId
    );

    if (
      player.officialValue !== null ||
      player.readyForOfficialValuation
    ) {
      issues.push(
        "Official valuation data is not supported."
      );
    }
  }

  for (const player of valuedPlayers) {
    const label =
      player.playerName;

    if (
      !player.nflversePlayerId?.trim() ||
      nflIds.has(
        player.nflversePlayerId
      )
    ) {
      issues.push(
        `${label}: invalid or duplicate NFL identity.`
      );
    } else {
      nflIds.add(
        player.nflversePlayerId
      );
    }

    if (
      !player.playerName.trim() ||
      !["QB", "RB", "WR", "TE"]
        .includes(player.position)
    ) {
      issues.push(
        `${label}: invalid player details.`
      );
    }

    if (
      player.season !== dataset.season ||
      player.throughWeek !== dataset.throughWeek
    ) {
      issues.push(
        `${label}: valuation period mismatch.`
      );
    }

    if (
      player.status !== "experimental"
    ) {
      issues.push(
        `${label}: unsupported valuation status.`
      );
    }

    if (
      !validScore(
        player.identityConfidence
      ) ||
      player.identityConfidence <
        BLTI_STORAGE_POLICY
          .minimumIdentityConfidence
    ) {
      issues.push(
        `${label}: insufficient identity confidence.`
      );
    }

    if (
      !Number.isInteger(
        player.recordedGames
      ) ||
      player.recordedGames <
        BLTI_STORAGE_POLICY
          .minimumRecordedGames
    ) {
      issues.push(
        `${label}: insufficient recorded games.`
      );
    }

    if (
      player.experimentalValue === null ||
      !validScore(
        player.experimentalValue
      )
    ) {
      issues.push(
        `${label}: invalid experimental value.`
      );
    }

    if (!player.components) {
      issues.push(
        `${label}: valuation components missing.`
      );

      continue;
    }

    const components =
      player.components;

    if (
      componentNames.some(
        name =>
          !validScore(
            components[name]
          )
      )
    ) {
      issues.push(
        `${label}: invalid valuation components.`
      );

      continue;
    }

    const recalculated =
      calculateBltiWeightedScore(
        components
      );

    if (
      recalculated !==
      player.experimentalValue
    ) {
      issues.push(
        `${label}: valuation formula mismatch.`
      );
    }
  }

  return {
    eligible:
      issues.length === 0,

    totalMarketPlayers:
      dataset.totalMarketPlayers,

    eligiblePlayers:
      valuedPlayers.length,

    issues:
      [...new Set(issues)],

    automaticWritesEnabled: false,

    officialRulingsEnabled: false,

    databaseWrites: 0,
  };
}

export function prepareBltiStorage(
  dataset: BltiStorageDataset,

  authorization: BltiStorageAuthorization,

  now = new Date()
) {
  const eligibility =
    evaluateBltiStorageEligibility(
      dataset,
      authorization,
      now
    );

  if (!eligibility.eligible) {
    return {
      status: "blocked" as const,

      eligibility,

      run: null,

      players:
        [] as BltiStoragePlayer[],

      identifiers:
        [] as BltiStorageIdentifier[],

      snapshots:
        [] as BltiStorageSnapshot[],

      databaseWrites: 0,

      officialRulingsEnabled: false,
    };
  }

  const run: BltiStorageRun = {
    run_key:
      createBltiStorageRunKey(
        dataset
      ),

    formula_version:
      dataset.formulaVersion,

    season:
      dataset.season,

    through_week:
      dataset.throughWeek,

    calculated_at:
      dataset.calculatedAt,

    market_retrieved_at:
      dataset.marketRetrievedAt,

    total_market_players:
      dataset.totalMarketPlayers,

    valued_players:
      dataset.valuedPlayers,

    unresolved_players:
      dataset.unresolvedPlayers,

    identity_match_rate:
      dataset.identityMatchRate,

    market_quality_passed: true,

    source_access_authorized: true,

    retention_authorized: true,

    authorization_evidence:
      authorization.authorizationEvidence!,

    historical_calibration_verified:
      false,

    official_rulings_enabled: false,

    weights:
      dataset.weights,

    replacement_baselines:
      dataset.replacementBaselines,

    status: "pending",
  };

  const players:
    BltiStoragePlayer[] = [];

  const identifiers:
    BltiStorageIdentifier[] = [];

  const snapshots:
    BltiStorageSnapshot[] = [];

  for (const player of dataset.players) {
    if (
      player.experimentalValue === null ||
      !player.nflversePlayerId ||
      !player.components
    ) {
      continue;
    }

    players.push({
      nflverse_player_id:
        player.nflversePlayerId,

      player_name:
        player.playerName,

      position:
        player.position,

      last_recorded_team:
        player.team,

      identity_verified: false,

      source_access_authorized: true,

      retention_authorized: true,
    });

    identifiers.push({
      nflversePlayerId:
        player.nflversePlayerId,

      provider: "fantasycalc",

      provider_player_id:
        player.marketPlayerId,

      identity_confidence:
        player.identityConfidence,

      identity_verified: false,

      source_access_authorized: true,

      retention_authorized: true,
    });

    snapshots.push({
      nflversePlayerId:
        player.nflversePlayerId,

      experimental_value:
        player.experimentalValue,

      official_value: null,

      market_score:
        player.components.market,

      recent_production_score:
        player.components.recentProduction,

      season_production_score:
        player.components.seasonProduction,

      positional_scarcity_score:
        player.components.positionalScarcity,

      workload_score:
        player.components.workload,

      consistency_score:
        player.components.consistency,

      identity_confidence:
        player.identityConfidence,

      recorded_games:
        player.recordedGames,

      issues:
        [...player.issues],

      ready_for_official_valuation:
        false,
    });
  }

  return {
    status: "prepared" as const,

    eligibility,

    run,

    players,

    identifiers,

    snapshots,

    databaseWrites: 0,

    officialRulingsEnabled: false,
  };
}

export type BltiPreparedStorage =
  ReturnType<typeof prepareBltiStorage>;