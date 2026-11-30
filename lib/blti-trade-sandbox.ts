import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "./blti-normalization";

import {
  selectBltiValuationDataset,
} from "./blti-valuation-fallback";

import {
  evaluateExperimentalBltiTrade,
  BLTI_TRADE_POLICY,
} from "./blti-trade-evaluator";

import type {
  BltiStorageDataset,
} from "./blti-valuation-storage";

import type {
  BltiTradeRequest,
} from "./blti-trade-evaluator";

export const BLTI_SANDBOX_POLICY = {
  mode: "fictional-sandbox",

  fictionalDataOnly: true,

  productionDataEnabled: false,

  officialRulingsEnabled: false,

  databaseWritesEnabled: false,

  maximumPlayersPerSide:
    BLTI_TRADE_POLICY.maximumPlayersPerSide,

  maximumGap:
    BLTI_TRADE_POLICY.maximumGap,

  surplusPlayerDiscount:
    BLTI_TRADE_POLICY.surplusPlayerDiscount,
} as const;

const FIXTURE_NOW =
  "2026-11-30T12:00:00.000Z";

const POSITIONS = [
  "QB",
  "RB",
  "WR",
  "TE",
] as const;

const TEAMS = [
  "TST-A",
  "TST-B",
  "TST-C",
  "TST-D",
  "TST-E",
] as const;

export type SandboxPosition =
  typeof POSITIONS[number];

export type SandboxPlayer = {
  id: string;

  name: string;

  position: SandboxPosition;

  team: string;

  value: number;

  identityConfidence: number;

  recordedGames: number;
};

export function createBltiSandboxDataset():
  BltiStorageDataset {

  const sampleValues = [
    90,
    65,
    64.99,
    65.01,
    20,
    40,
    50,
    50,
    100,
    0,
  ];

  const players = Array.from(
    { length: 60 },

    (_, index) => {
      const value =
        sampleValues[index] ??
        (25 + (index * 7) % 65);

      const components = {
        market: value,

        recentProduction: value,

        seasonProduction: value,

        positionalScarcity: value,

        workload: value,

        consistency: value,
      };

      return {
        marketPlayerId:
          `sandbox-market-${index + 1}`,

        nflversePlayerId:
          `sandbox-player-${index + 1}`,

        playerName:
          `Fictional Player ${String(index + 1).padStart(2, "0")}`,

        position:
          POSITIONS[index % POSITIONS.length],

        team:
          TEAMS[index % TEAMS.length],

        season: 2026,

        throughWeek: 12,

        marketValue: 5000,

        experimentalValue:
          calculateBltiWeightedScore(
            components
          ),

        officialValue: null,

        identityConfidence: 95,

        recordedGames: 10,

        components,

        status: "experimental" as const,

        issues: [],

        historicalCalibrationVerified:
          false as const,

        readyForOfficialValuation:
          false as const,
      };
    }
  );

  return {
    formulaVersion:
      BLTI_NORMALIZATION_POLICY.version,

    calculatedAt:
      "2026-11-30T11:00:00.000Z",

    marketRetrievedAt:
      "2026-11-30T10:00:00.000Z",

    season: 2026,

    throughWeek: 12,

    weights:
      BLTI_NORMALIZATION_POLICY.weights,

    replacementRanks:
      BLTI_NORMALIZATION_POLICY.replacementRanks,

    replacementBaselines: {
      QB: 15,

      RB: 10,

      WR: 10,

      TE: 8,
    },

    totalMarketPlayers:
      players.length,

    valuedPlayers:
      players.length,

    unresolvedPlayers: 0,

    marketQualityPassed: true,

    identityMatchRate: 100,

    players,

    historicalCalibrationVerified: false,

    // Synthetic test flags only.
    // These do not establish real provider permission.

    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    readyForOfficialValuation: false,

    officialRulingsEnabled: false,

    automaticUpdatesEnabled: false,

    databaseWrites: 0,
  };
}

export function getBltiSandboxCatalog():
  SandboxPlayer[] {

  return createBltiSandboxDataset()
    .players.map(player => ({
      id: player.nflversePlayerId!,

      name: player.playerName,

      position: player.position,

      team: player.team!,

      value: player.experimentalValue!,

      identityConfidence:
        player.identityConfidence,

      recordedGames:
        player.recordedGames,
    }))
    .sort(
      (a, b) =>
        b.value - a.value ||
        a.name.localeCompare(b.name)
    );
}

export function searchBltiSandboxPlayers(
  query = "",

  position = "ALL",

  team = "ALL"
): SandboxPlayer[] {
  const search =
    query.trim().toLowerCase();

  return getBltiSandboxCatalog().filter(
    player => {
      const matchesQuery =
        !search ||
        player.name.toLowerCase().includes(search) ||
        player.id.toLowerCase().includes(search);

      const matchesPosition =
        position === "ALL" ||
        player.position === position;

      const matchesTeam =
        team === "ALL" ||
        player.team === team;

      return (
        matchesQuery &&
        matchesPosition &&
        matchesTeam
      );
    }
  );
}

export function validateBltiSandboxTrade(
  input: unknown
): BltiTradeRequest | null {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return null;
  }

  const candidate =
    input as Record<string, unknown>;

  const a = candidate.a;

  const b = candidate.b;

  if (
    !Array.isArray(a) ||
    !Array.isArray(b)
  ) {
    return null;
  }

  const maximum =
    BLTI_SANDBOX_POLICY.maximumPlayersPerSide;

  if (
    a.length < 1 ||
    b.length < 1 ||
    a.length > maximum ||
    b.length > maximum
  ) {
    return null;
  }

  const requested = [
    ...a,
    ...b,
  ];

  if (
    requested.some(
      id =>
        typeof id !== "string" ||
        id.length > 64 ||
        !/^sandbox-player-[1-9][0-9]*$/.test(id)
    )
  ) {
    return null;
  }

  if (
    new Set(requested).size !==
    requested.length
  ) {
    return null;
  }

  const allowedIds = new Set(
    getBltiSandboxCatalog()
      .map(player => player.id)
  );

  if (
    requested.some(
      id => !allowedIds.has(id)
    )
  ) {
    return null;
  }

  return {
    a: [...a] as string[],

    b: [...b] as string[],
  };
}

export function evaluateBltiSandboxTrade(
  input: unknown
) {
  const trade =
    validateBltiSandboxTrade(input);

  if (!trade) {
    return {
      mode: "fictional-sandbox" as const,

      status: "invalid-request" as const,

      assessment: null,

      players: [],

      issues: [
        "Select one to three unique fictional players per side.",
      ],

      officialRuling: null,

      officialRulingsEnabled: false as const,

      rosterAnalysisAvailable: false as const,

      fictionalDataOnly: true as const,

      databaseWrites: 0 as const,
    };
  }

  const selection =
    selectBltiValuationDataset(
      null,

      [
        {
          origin: "stored",

          authorizationEvidence:
            "Synthetic fixture only. No external provider data.",

          dataset:
            createBltiSandboxDataset(),
        },
      ],

      {
        season: 2026,

        expectedWeek: 12,

        now: new Date(FIXTURE_NOW),
      }
    );

  const result =
    evaluateExperimentalBltiTrade(
      selection,

      trade
    );

  return {
    ...result,

    mode: "fictional-sandbox" as const,

    fictionalDataOnly: true as const,

    databaseWrites: 0 as const,

    officialRuling: null,

    officialRulingsEnabled: false as const,

    issues: [
      "All players and valuations are fictional.",

      "Freshness is simulated using a fixed test clock.",

      ...result.issues,
    ],
  };
}