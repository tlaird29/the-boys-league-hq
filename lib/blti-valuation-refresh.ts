import {
  fetchFantasyCalcMarketValues,
} from "./fantasycalc-market-source";

import {
  fetchNflversePlayerWeeks,
} from "./nflverse-player-source";

import {
  buildBltiValuations,
} from "./blti-normalization";

import {
  prepareBltiStorage,
} from "./blti-valuation-storage";

export const BLTI_REFRESH_POLICY = {
  version: "1.0.0",

  schedule: "0 17 * * 3",

  minimumWeek: 3,

  maximumWeek: 18,

  minimumValuedPlayers: 50,

  automaticStorageEnabled: false,

  officialRulingsEnabled: false,
} as const;

export type BltiRefreshStatus =
  | "disabled"
  | "already-running"
  | "insufficient-data"
  | "calculated-storage-blocked"
  | "failed";

export type BltiRefreshResult = {
  status: BltiRefreshStatus;

  startedAt: string;

  completedAt: string;

  season: number | null;

  throughWeek: number | null;

  totalMarketPlayers: number;

  valuedPlayers: number;

  unresolvedPlayers: number;

  marketQualityPassed: boolean;

  storageEligible: boolean;

  databaseWrites: 0;

  officialRulingsEnabled: false;

  issues: string[];
};

type WeekRecord = {
  season: number;

  week: number;

  seasonType: string;
};

export function detectBltiSeason(
  now = new Date()
): number {
  if (!Number.isFinite(now.getTime())) {
    throw new Error(
      "Invalid BLTI refresh date."
    );
  }

  const year =
    now.getUTCFullYear();

  const month =
    now.getUTCMonth() + 1;

  return month <= 8
    ? year - 1
    : year;
}

export function detectLatestBltiWeek(
  records: readonly WeekRecord[],

  season: number
): number | null {
  const maximumWeek =
    season === 2020 ? 17 : 18;

  const weeks = records
    .filter(
      record =>
        record.season === season &&
        record.seasonType === "REG" &&
        Number.isInteger(record.week) &&
        record.week >= 1 &&
        record.week <= maximumWeek
    )
    .map(
      record => record.week
    );

  return weeks.length > 0
    ? Math.max(...weeks)
    : null;
}

export function isBltiRefreshEnabled(
  value: string | undefined
): boolean {
  return value === "true";
}

export function isBltiSeasonActive(
  now = new Date()
): boolean {
  if (!Number.isFinite(now.getTime())) {
    return false;
  }

  const month =
    now.getUTCMonth() + 1;

  return month >= 9 ||
    month === 1;
}

function createResult(
  startedAt: string,

  status: BltiRefreshStatus,

  changes:
    Partial<BltiRefreshResult> = {}
): BltiRefreshResult {
  return {
    startedAt,

    completedAt:
      new Date().toISOString(),

    season: null,

    throughWeek: null,

    totalMarketPlayers: 0,

    valuedPlayers: 0,

    unresolvedPlayers: 0,

    marketQualityPassed: false,

    storageEligible: false,

    issues: [],

    ...changes,

    status,

    databaseWrites: 0,

    officialRulingsEnabled: false,
  };
}

let refreshRunning = false;

export async function refreshBltiValuations(
  enabled = isBltiRefreshEnabled(
    process.env.BLTI_REFRESH_ENABLED
  )
): Promise<BltiRefreshResult> {
  const startedAt =
    new Date().toISOString();

  if (!enabled) {
    return createResult(
      startedAt,

      "disabled",

      {
        issues: [
          "Automatic BLTI refresh is disabled.",
        ],
      }
    );
  }

  if (!isBltiSeasonActive()) {
    return createResult(
      startedAt,

      "disabled",

      {
        issues: [
          "Automatic refresh is paused outside the regular-season calendar window.",
        ],
      }
    );
  }

  if (refreshRunning) {
    return createResult(
      startedAt,

      "already-running",

      {
        issues: [
          "A refresh is already running in this process.",
        ],
      }
    );
  }

  refreshRunning = true;

  let season: number | null = null;

  let throughWeek: number | null = null;

  try {
    season =
      detectBltiSeason();

    if (
      new Date().getUTCMonth() === 0
    ) {
      season =
        new Date().getUTCFullYear() - 1;
    }

    const nflverse =
      await fetchNflversePlayerWeeks(
        season
      );

    throughWeek =
      detectLatestBltiWeek(
        nflverse.players,

        season
      );

    if (
      throughWeek === null ||
      throughWeek <
        BLTI_REFRESH_POLICY.minimumWeek
    ) {
      return createResult(
        startedAt,

        "insufficient-data",

        {
          season,

          throughWeek,

          issues: [
            "Insufficient regular-season statistical coverage.",
          ],
        }
      );
    }

    const market =
      await fetchFantasyCalcMarketValues();

    const dataset =
      buildBltiValuations(
        market,

        nflverse.players,

        season,

        throughWeek
      );

    const summary = {
      season,

      throughWeek,

      totalMarketPlayers:
        dataset.totalMarketPlayers,

      valuedPlayers:
        dataset.valuedPlayers,

      unresolvedPlayers:
        dataset.unresolvedPlayers,

      marketQualityPassed:
        dataset.marketQualityPassed,
    };

    if (
      !dataset.marketQualityPassed ||
      dataset.valuedPlayers <
        BLTI_REFRESH_POLICY
          .minimumValuedPlayers
    ) {
      return createResult(
        startedAt,

        "insufficient-data",

        {
          ...summary,

          issues: [
            "Refresh did not meet minimum valuation coverage requirements.",
          ],
        }
      );
    }

    const storage =
      prepareBltiStorage(
        dataset,

        {
          sourceAccessAuthorized: false,

          retentionAuthorized: false,

          authorizationEvidence: null,
        }
      );

    return createResult(
      startedAt,

      "calculated-storage-blocked",

      {
        ...summary,

        storageEligible:
          storage.eligibility.eligible,

        issues: [
          ...storage.eligibility.issues,

          "Production valuation storage remains disabled.",
        ],
      }
    );
  } catch {
    return createResult(
      startedAt,

      "failed",

      {
        season,

        throughWeek,

        issues: [
          "BLTI refresh failed during data retrieval or valuation processing.",
        ],
      }
    );
  } finally {
    refreshRunning = false;
  }
}