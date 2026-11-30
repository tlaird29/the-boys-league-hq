import type {
  FantasyCalcMarketDataset,
  FantasyCalcPosition,
} from "./fantasycalc-market-source";

export const MARKET_QUALITY_POLICY = {
  minimumPlayers: 100,
  minimumPositivePlayers: 50,
  minimumPositionPlayers: 5,
  maximumAgeHours: 48,
  maximumFutureMinutes: 5,
  maximumExcludedRatio: 0.5,
} as const;

export type MarketQualityReport = {
  source: "fantasycalc";
  checkedAt: string;
  retrievedAt: string;
  totalPlayers: number;
  positiveValuePlayers: number;
  excludedRows: number;
  excludedRatio: number;
  ageHours: number | null;
  positionCounts: Record<
    FantasyCalcPosition,
    number
  >;
  issues: string[];
  warnings: string[];
  passed: boolean;
  eligibleForNormalization: boolean;
  readyForOfficialValuation: false;
};

export function evaluateMarketDataQuality(
  dataset: FantasyCalcMarketDataset,
  now = new Date()
): MarketQualityReport {
  const issues: string[] = [];

  const warnings: string[] = [];

  const positionCounts: Record<
    FantasyCalcPosition,
    number
  > = {
    QB: 0,
    RB: 0,
    WR: 0,
    TE: 0,
  };

  const seenIds = new Set<string>();

  let positiveValuePlayers = 0;

  const retrievedTime = Date.parse(
    dataset.retrievedAt
  );

  const ageHours = Number.isFinite(
    retrievedTime
  )
    ? (
        now.getTime() - retrievedTime
      ) / 3600000
    : null;

  if (ageHours === null) {
    issues.push(
      "Market retrieval timestamp is invalid."
    );
  } else {
    if (
      ageHours >
      MARKET_QUALITY_POLICY.maximumAgeHours
    ) {
      issues.push(
        "Market data is older than the allowed limit."
      );
    }

    if (
      ageHours <
      -MARKET_QUALITY_POLICY.maximumFutureMinutes / 60
    ) {
      issues.push(
        "Market retrieval timestamp is in the future."
      );
    }
  }

  if (
    dataset.settings.isDynasty !== false ||
    dataset.settings.numQbs !== 1 ||
    dataset.settings.numTeams !== 10 ||
    dataset.settings.ppr !== 1
  ) {
    issues.push(
      "Market settings do not match league format."
    );
  }

  if (
    dataset.players.length <
    MARKET_QUALITY_POLICY.minimumPlayers
  ) {
    issues.push(
      "Insufficient eligible market players."
    );
  }

  if (
    dataset.eligiblePlayers !==
    dataset.players.length
  ) {
    issues.push(
      "Eligible player count is inconsistent."
    );
  }

  if (
    dataset.sourceRows !==
    dataset.eligiblePlayers +
      dataset.excludedRows ||
    dataset.excludedRows < 0 ||
    dataset.sourceRows <= 0
  ) {
    issues.push(
      "Market source row counts are inconsistent."
    );
  }

  for (const player of dataset.players) {
    if (
      seenIds.has(player.sourcePlayerId)
    ) {
      issues.push(
        `Duplicate market ID: ${player.sourcePlayerId}`
      );
    }

    seenIds.add(player.sourcePlayerId);

    if (
      !Number.isFinite(player.marketValue) ||
      player.marketValue < 0
    ) {
      issues.push(
        `Invalid market value: ${player.playerName}`
      );

      continue;
    }

    if (
      !player.sourcePlayerId ||
      !player.playerName ||
      !Object.prototype.hasOwnProperty.call(
        positionCounts,
        player.position
      )
    ) {
      issues.push(
        "Invalid market player identity."
      );

      continue;
    }

    if (player.marketValue > 0) {
      positiveValuePlayers++;

      positionCounts[player.position]++;
    }
  }

  if (
    positiveValuePlayers <
    MARKET_QUALITY_POLICY.minimumPositivePlayers
  ) {
    issues.push(
      "Insufficient players with positive market values."
    );
  }

  for (const position of [
    "QB",
    "RB",
    "WR",
    "TE",
  ] as const) {
    if (
      positionCounts[position] <
      MARKET_QUALITY_POLICY.minimumPositionPlayers
    ) {
      issues.push(
        `Insufficient positive market coverage at ${position}.`
      );
    }
  }

  const excludedRatio =
    dataset.sourceRows > 0
      ? dataset.excludedRows /
        dataset.sourceRows
      : 1;

  if (
    excludedRatio >
    MARKET_QUALITY_POLICY.maximumExcludedRatio
  ) {
    issues.push(
      "Too many source rows were excluded."
    );
  }

  if (dataset.excludedRows > 0) {
    warnings.push(
      `${dataset.excludedRows} unsupported, invalid or duplicate rows were excluded.`
    );
  }

  warnings.push(
    "External market values do not explicitly account for six-point passing touchdowns."
  );

  warnings.push(
    "Retrieval timestamp does not establish when the provider last updated its values."
  );

  warnings.push(
    "Market values require league-specific normalization before official use."
  );

  const passed = issues.length === 0;

  return {
    source: "fantasycalc",

    checkedAt: now.toISOString(),

    retrievedAt: dataset.retrievedAt,

    totalPlayers: dataset.players.length,

    positiveValuePlayers,

    excludedRows: dataset.excludedRows,

    excludedRatio,

    ageHours,

    positionCounts,

    issues,

    warnings,

    passed,

    eligibleForNormalization: passed,

    readyForOfficialValuation: false,
  };
}

export function assertMarketDataQuality(
  dataset: FantasyCalcMarketDataset
): MarketQualityReport {
  const report =
    evaluateMarketDataQuality(dataset);

  if (!report.passed) {
    throw new Error(
      "Market data quality validation failed: " +
        report.issues.join(" | ")
    );
  }

  return report;
}