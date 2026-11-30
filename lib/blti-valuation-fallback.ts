import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "./blti-normalization";

import type {
  BltiPlayerValuation,
} from "./blti-normalization";

import type {
  BltiStorageDataset,
} from "./blti-valuation-storage";

export const BLTI_FALLBACK_POLICY = {
  version: "1.0.0",

  freshMarketAgeHours: 48,

  maximumFallbackAgeHours: 168,

  maximumStatisticalWeekLag: 1,

  minimumValuedPlayers: 50,

  minimumIdentityConfidence: 95,

  minimumRecordedGames: 3,

  minimumPositionCoverage: 5,

  allowCrossSeasonFallback: false,

  allowMixedSnapshotTrades: false,

  allowMissingPlayerSubstitution: false,

  automaticStorageEnabled: false,

  officialRulingsEnabled: false,
} as const;

export type BltiFreshness =
  | "fresh"
  | "stale"
  | "expired"
  | "invalid";

export type BltiAvailability =
  | "live"
  | "fallback"
  | "unavailable";

export type BltiFallbackContext = {
  season: number;

  expectedWeek: number;

  now?: Date;
};

export type BltiFallbackCandidate = {
  dataset: BltiStorageDataset;

  origin:
    | "live"
    | "stored";

  authorizationEvidence:
    string | null;
};

export type BltiDatasetAssessment = {
  eligible: boolean;

  freshness: BltiFreshness;

  marketAgeHours: number | null;

  calculationAgeHours: number | null;

  statisticalWeekLag: number | null;

  valuedPlayers: number;

  coverageRate: number;

  positionCoverage: Record<
    "QB" | "RB" | "WR" | "TE",
    number
  >;

  issues: string[];

  officialRulingsEnabled: false;
};

export type BltiFallbackSelection = {
  status: BltiAvailability;

  candidate:
    BltiFallbackCandidate | null;

  assessment:
    BltiDatasetAssessment | null;

  rejectedCandidates: {
    origin: "live" | "stored";

    issues: string[];
  }[];

  issues: string[];

  automaticStorageEnabled: false;

  officialRulingsEnabled: false;
};

function validScore(
  value: number
): boolean {
  return (
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function round(
  value: number
): number {
  return Math.round(
    value * 100
  ) / 100;
}

export function classifyBltiFreshness(
  marketRetrievedAt: string,

  calculatedAt: string,

  now = new Date()
) {
  const marketTime =
    Date.parse(marketRetrievedAt);

  const calculationTime =
    Date.parse(calculatedAt);

  const nowTime =
    now.getTime();

  if (
    !Number.isFinite(marketTime) ||
    !Number.isFinite(calculationTime) ||
    !Number.isFinite(nowTime) ||
    marketTime > calculationTime ||
    calculationTime > nowTime
  ) {
    return {
      freshness: "invalid" as const,

      marketAgeHours: null,

      calculationAgeHours: null,
    };
  }

  const marketAgeHours =
    (nowTime - marketTime) /
    3600000;

  const calculationAgeHours =
    (nowTime - calculationTime) /
    3600000;

  let freshness: BltiFreshness =
    "fresh";

  if (
    marketAgeHours >
    BLTI_FALLBACK_POLICY
      .maximumFallbackAgeHours
  ) {
    freshness = "expired";
  } else if (
    marketAgeHours >
    BLTI_FALLBACK_POLICY
      .freshMarketAgeHours
  ) {
    freshness = "stale";
  }

  return {
    freshness,

    marketAgeHours:
      round(marketAgeHours),

    calculationAgeHours:
      round(calculationAgeHours),
  };
}

export function assessBltiFallbackCandidate(
  candidate: BltiFallbackCandidate,

  context: BltiFallbackContext
): BltiDatasetAssessment {
  const dataset =
    candidate.dataset;

  const issues: string[] = [];

  const now =
    context.now ?? new Date();

  const freshness =
    classifyBltiFreshness(
      dataset.marketRetrievedAt,

      dataset.calculatedAt,

      now
    );

  const positionCoverage = {
    QB: 0,

    RB: 0,

    WR: 0,

    TE: 0,
  };

  if (
    freshness.freshness === "invalid"
  ) {
    issues.push(
      "Invalid valuation timestamps."
    );
  }

  if (
    freshness.freshness === "expired"
  ) {
    issues.push(
      "Valuation snapshot has expired."
    );
  }

  if (
    candidate.origin === "live" &&
    freshness.freshness !== "fresh"
  ) {
    issues.push(
      "Live valuation data is not fresh."
    );
  }

  if (
    !dataset.sourceAccessAuthorized ||
    !candidate.authorizationEvidence?.trim()
  ) {
    issues.push(
      "Source access authorization is unverified."
    );
  }

  if (
    candidate.origin === "stored" &&
    !dataset.retentionAuthorized
  ) {
    issues.push(
      "Stored valuation retention is unauthorized."
    );
  }

  if (
    dataset.formulaVersion !==
    BLTI_NORMALIZATION_POLICY.version
  ) {
    issues.push(
      "Incompatible BLTI formula version."
    );
  }

  if (!dataset.marketQualityPassed) {
    issues.push(
      "Market data quality requirements failed."
    );
  }

  if (
    dataset.officialRulingsEnabled ||
    dataset.readyForOfficialValuation ||
    dataset.historicalCalibrationVerified
  ) {
    issues.push(
      "Unsupported official valuation state."
    );
  }

  const componentNames =
    Object.keys(
      BLTI_NORMALIZATION_POLICY.weights
    ) as (
      keyof typeof
        BLTI_NORMALIZATION_POLICY.weights
    )[];

  for (const name of componentNames) {
    if (
      dataset.weights[name] !==
      BLTI_NORMALIZATION_POLICY
        .weights[name]
    ) {
      issues.push(
        `Incompatible formula weight: ${name}.`
      );
    }
  }

  const maximumWeek =
    context.season === 2020
      ? 17
      : 18;

  const validContext =
    Number.isInteger(context.season) &&
    context.season >= 2020 &&
    context.season <= 2100 &&
    Number.isInteger(
      context.expectedWeek
    ) &&
    context.expectedWeek >= 1 &&
    context.expectedWeek <= maximumWeek;

  if (!validContext) {
    issues.push(
      "Invalid expected NFL season or week."
    );
  }

  if (
    dataset.season !==
    context.season
  ) {
    issues.push(
      "Cross-season valuation fallback is prohibited."
    );
  }

  let statisticalWeekLag:
    number | null = null;

  if (
    !Number.isInteger(
      dataset.throughWeek
    ) ||
    dataset.throughWeek < 1 ||
    dataset.throughWeek > maximumWeek
  ) {
    issues.push(
      "Invalid valuation statistical week."
    );
  } else if (validContext) {
    statisticalWeekLag =
      context.expectedWeek -
      dataset.throughWeek;

    if (statisticalWeekLag < 0) {
      issues.push(
        "Valuation contains future statistical weeks."
      );
    }

    if (
      statisticalWeekLag >
      BLTI_FALLBACK_POLICY
        .maximumStatisticalWeekLag
    ) {
      issues.push(
        "Statistical data is too far behind."
      );
    }

    if (
      candidate.origin === "live" &&
      statisticalWeekLag !== 0
    ) {
      issues.push(
        "Live valuation does not cover the expected week."
      );
    }
  }

  if (
    !validScore(
      dataset.identityMatchRate
    )
  ) {
    issues.push(
      "Invalid identity match rate."
    );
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
      "Valuation dataset counts do not reconcile."
    );
  }

  if (
    valuedPlayers.length <
    BLTI_FALLBACK_POLICY
      .minimumValuedPlayers
  ) {
    issues.push(
      "Insufficient overall valuation coverage."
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
        "Invalid or duplicate market player identity."
      );
    }

    marketIds.add(
      player.marketPlayerId
    );

    if (
      player.officialValue !== null ||
      player.readyForOfficialValuation ||
      player.historicalCalibrationVerified
    ) {
      issues.push(
        "Unexpected official player valuation."
      );
    }
  }

  for (const player of valuedPlayers) {
    const label =
      player.playerName;

    if (
      !player.playerName.trim() ||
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
      player.season !== dataset.season ||
      player.throughWeek !==
        dataset.throughWeek
    ) {
      issues.push(
        `${label}: inconsistent valuation period.`
      );
    }

    if (
      player.status !== "experimental"
    ) {
      issues.push(
        `${label}: invalid valuation status.`
      );
    }

    if (
      !validScore(
        player.identityConfidence
      ) ||
      player.identityConfidence <
        BLTI_FALLBACK_POLICY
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
        BLTI_FALLBACK_POLICY
          .minimumRecordedGames
    ) {
      issues.push(
        `${label}: insufficient performance sample.`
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

    if (
      !player.components ||
      componentNames.some(
        name =>
          !validScore(
            player.components![name]
          )
      )
    ) {
      issues.push(
        `${label}: invalid valuation components.`
      );
    } else if (
      calculateBltiWeightedScore(
        player.components
      ) !== player.experimentalValue
    ) {
      issues.push(
        `${label}: valuation formula mismatch.`
      );
    }

    if (
      player.position === "QB" ||
      player.position === "RB" ||
      player.position === "WR" ||
      player.position === "TE"
    ) {
      positionCoverage[
        player.position
      ]++;
    } else {
      issues.push(
        `${label}: unsupported position.`
      );
    }
  }

  for (const position of [
    "QB",
    "RB",
    "WR",
    "TE",
  ] as const) {
    if (
      positionCoverage[position] <
      BLTI_FALLBACK_POLICY
        .minimumPositionCoverage
    ) {
      issues.push(
        `Insufficient ${position} valuation coverage.`
      );
    }

    const baseline =
      dataset.replacementBaselines[
        position
      ];

    if (
      baseline === null ||
      !Number.isFinite(baseline) ||
      baseline < 0
    ) {
      issues.push(
        `Missing ${position} replacement baseline.`
      );
    }
  }

  const coverageRate =
    dataset.players.length > 0
      ? round(
          valuedPlayers.length /
          dataset.players.length *
          100
        )
      : 0;

  return {
    eligible:
      issues.length === 0,

    ...freshness,

    statisticalWeekLag,

    valuedPlayers:
      valuedPlayers.length,

    coverageRate,

    positionCoverage,

    issues:
      [...new Set(issues)],

    officialRulingsEnabled: false,
  };
}

export function selectBltiValuationDataset(
  liveCandidate:
    BltiFallbackCandidate | null,

  storedCandidates:
    readonly BltiFallbackCandidate[],

  context: BltiFallbackContext
): BltiFallbackSelection {
  const rejectedCandidates:
    BltiFallbackSelection[
      "rejectedCandidates"
    ] = [];

  const fixedContext = {
    ...context,

    now:
      context.now ?? new Date(),
  };

  const eligible: {
    candidate: BltiFallbackCandidate;

    assessment: BltiDatasetAssessment;
  }[] = [];

  function inspect(
    candidate: BltiFallbackCandidate,

    expectedOrigin:
      "live" | "stored"
  ) {
    if (
      candidate.origin !== expectedOrigin
    ) {
      rejectedCandidates.push({
        origin:
          candidate.origin,

        issues: [
          "Incorrect valuation candidate origin.",
        ],
      });

      return;
    }

    const assessment =
      assessBltiFallbackCandidate(
        candidate,

        fixedContext
      );

    if (assessment.eligible) {
      eligible.push({
        candidate,

        assessment,
      });
    } else {
      rejectedCandidates.push({
        origin:
          candidate.origin,

        issues:
          assessment.issues,
      });
    }
  }

  if (liveCandidate) {
    inspect(
      liveCandidate,

      "live"
    );
  }

  for (
    const candidate of storedCandidates
  ) {
    inspect(
      candidate,

      "stored"
    );
  }

  eligible.sort(
    (a, b) =>
      (
        b.candidate.dataset.throughWeek -
        a.candidate.dataset.throughWeek
      ) ||
      (
        Date.parse(
          b.candidate.dataset
            .marketRetrievedAt
        ) -
        Date.parse(
          a.candidate.dataset
            .marketRetrievedAt
        )
      ) ||
      (
        Date.parse(
          b.candidate.dataset
            .calculatedAt
        ) -
        Date.parse(
          a.candidate.dataset
            .calculatedAt
        )
      ) ||
      (
        Number(
          b.candidate.origin === "live"
        ) -
        Number(
          a.candidate.origin === "live"
        )
      )
  );

  const selected =
    eligible[0];

  if (!selected) {
    return {
      status: "unavailable",

      candidate: null,

      assessment: null,

      rejectedCandidates,

      issues: [
        "No eligible valuation dataset is available.",

        "Trade evaluation must not proceed with missing or unverified data.",
      ],

      automaticStorageEnabled: false,

      officialRulingsEnabled: false,
    };
  }

  const status =
    selected.candidate.origin === "live"
      ? "live"
      : "fallback";

  const issues: string[] = [];

  if (status === "fallback") {
    issues.push(
      "Using a previously validated valuation snapshot."
    );
  }

  if (
    selected.assessment.freshness ===
    "stale"
  ) {
    issues.push(
      "Market valuation data is stale."
    );
  }

  if (
    (
      selected.assessment
        .statisticalWeekLag ?? 0
    ) > 0
  ) {
    issues.push(
      "Statistical data is one week behind."
    );
  }

  issues.push(
    "Valuations remain experimental and cannot issue official trade rulings."
  );

  return {
    status,

    candidate:
      selected.candidate,

    assessment:
      selected.assessment,

    rejectedCandidates,

    issues,

    automaticStorageEnabled: false,

    officialRulingsEnabled: false,
  };
}

export async function resolveBltiValuationDataset(
  loadLive:
    () => Promise<
      BltiFallbackCandidate | null
    >,

  loadStored:
    () => Promise<
      readonly BltiFallbackCandidate[]
    >,

  context: BltiFallbackContext
): Promise<BltiFallbackSelection> {
  const results =
    await Promise.allSettled([
      loadLive(),

      loadStored(),
    ] as const);

  const live =
    results[0].status === "fulfilled"
      ? results[0].value
      : null;

  const stored =
    results[1].status === "fulfilled"
      ? results[1].value
      : [];

  const selection =
    selectBltiValuationDataset(
      live,

      stored,

      context
    );

  const issues = [
    ...selection.issues,
  ];

  if (
    results[0].status === "rejected"
  ) {
    issues.push(
      "Live valuation provider failed."
    );
  }

  if (
    results[1].status === "rejected"
  ) {
    issues.push(
      "Stored valuation retrieval failed."
    );
  }

  return {
    ...selection,

    issues,
  };
}

export function resolveBltiTradePlayers(
  selection: BltiFallbackSelection,

  requestedNflverseIds:
    readonly string[]
) {
  const issues: string[] = [];

  const players:
    BltiPlayerValuation[] = [];

  const missingPlayerIds:
    string[] = [];

  const requested =
    requestedNflverseIds.map(
      id => id.trim()
    );

  if (
    requested.length === 0 ||
    requested.some(id => !id) ||
    new Set(requested).size !==
      requested.length
  ) {
    issues.push(
      "Invalid or duplicate requested player identities."
    );
  }

  if (
    !selection.candidate ||
    !selection.assessment?.eligible
  ) {
    issues.push(
      "No eligible valuation snapshot is available."
    );

    missingPlayerIds.push(
      ...requested
    );
  } else {
    const available =
      new Map(
        selection.candidate.dataset
          .players
          .filter(
            player =>
              player.nflversePlayerId !== null &&
              player.experimentalValue !== null &&
              player.status === "experimental"
          )
          .map(
            player => [
              player.nflversePlayerId!,
              player,
            ] as const
          )
      );

    for (const id of requested) {
      const player =
        available.get(id);

      if (!player) {
        missingPlayerIds.push(id);
      } else {
        players.push(player);
      }
    }
  }

  if (missingPlayerIds.length > 0) {
    issues.push(
      "One or more traded players lack eligible valuations."
    );
  }

  const complete =
    issues.length === 0 &&
    players.length === requested.length;

  const fresh =
    selection.assessment?.freshness ===
      "fresh" &&
    selection.assessment
      .statisticalWeekLag === 0;

  return {
    complete,

    players:
      complete ? players : [],

    missingPlayerIds,

    snapshotCalculatedAt:
      selection.candidate?.dataset
        .calculatedAt ?? null,

    marketRetrievedAt:
      selection.candidate?.dataset
        .marketRetrievedAt ?? null,

    availability:
      selection.status,

    confidence:
      !complete
        ? "unavailable" as const
        : fresh
          ? "provisional" as const
          : "degraded" as const,

    experimentalEvaluationAvailable:
      complete && fresh,

    displayOnly:
      complete && !fresh,

    issues: [
      ...selection.issues,
      ...issues,
    ],

    missingValuesSubstituted: false,

    mixedSnapshotsUsed: false,

    officialRulingsEnabled: false,
  };
}