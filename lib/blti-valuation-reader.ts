import {
  BLTI_FALLBACK_POLICY,
  assessBltiFallbackCandidate,
  selectBltiValuationDataset,
} from "./blti-valuation-fallback";

import {
  createBltiStorageRunKey,
} from "./blti-valuation-storage";

import type {
  BltiStorageDataset,
} from "./blti-valuation-storage";

import type {
  BltiFallbackCandidate,
  BltiFallbackContext,
  BltiFallbackSelection,
} from "./blti-valuation-fallback";

export const BLTI_READER_POLICY = {
  version: "1.0.0",

  maximumRetrievedRuns: 25,

  defaultRetrievedRuns: 10,

  maximumHistoryRecords: 100,

  productionReadsEnabled: false,

  productionWritesEnabled: false,

  officialRulingsEnabled: false,
} as const;

export type BltiStoredDatasetRecord = {
  runId: string;

  runKey: string;

  status: "complete";

  completedAt: string;

  authorizationEvidence: string;

  snapshotCount: number;

  dataset: BltiStorageDataset;
};

export interface BltiTestReaderAdapter {
  environment: "test";

  loadCompletedDatasets(
    season: number,

    expectedWeek: number,

    limit: number
  ): Promise<unknown>;
}

export type BltiReaderRejection = {
  runKey: string | null;

  issues: string[];
};

export type BltiReaderResult = {
  status:
    | "available"
    | "unavailable"
    | "blocked"
    | "failed";

  candidates: BltiFallbackCandidate[];

  rejectedRecords: BltiReaderRejection[];

  selection: BltiFallbackSelection;

  recordsRetrieved: number;

  recordsAccepted: number;

  productionDatabaseReads: 0;

  productionDatabaseWrites: 0;

  officialRulingsEnabled: false;

  issues: string[];
};

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonemptyString(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function validContext(
  context: BltiFallbackContext
): boolean {
  return (
    Number.isInteger(context.season) &&
    context.season >= 2020 &&
    context.season <= 2100 &&
    Number.isInteger(context.expectedWeek) &&
    context.expectedWeek >= 1 &&
    context.expectedWeek <=
      (context.season === 2020 ? 17 : 18) &&
    Number.isFinite(
      (context.now ?? new Date()).getTime()
    )
  );
}

function inspectStoredRecord(
  raw: unknown,

  context: BltiFallbackContext
): {
  candidate: BltiFallbackCandidate | null;

  rejection: BltiReaderRejection | null;
} {
  let runKey: string | null = null;

  function reject(
    ...issues: string[]
  ) {
    return {
      candidate: null,

      rejection: {
        runKey,

        issues,
      },
    };
  }

  try {
    if (!isObject(raw)) {
      return reject(
        "Invalid stored valuation record."
      );
    }

    if (typeof raw.runKey === "string") {
      runKey = raw.runKey;
    }

    if (
      !isNonemptyString(raw.runId) ||
      !runKey ||
      !/^[a-f0-9]{64}$/.test(runKey)
    ) {
      return reject(
        "Invalid stored run identity."
      );
    }

    if (raw.status !== "complete") {
      return reject(
        "Stored valuation run is incomplete."
      );
    }

    if (
      !isNonemptyString(
        raw.authorizationEvidence
      )
    ) {
      return reject(
        "Stored authorization evidence missing."
      );
    }

    if (
      !isNonemptyString(raw.completedAt) ||
      !isObject(raw.dataset)
    ) {
      return reject(
        "Stored valuation metadata missing."
      );
    }

    const dataset =
      raw.dataset as unknown as BltiStorageDataset;

    if (
      !Array.isArray(dataset.players) ||
      !isObject(dataset.weights) ||
      !isObject(dataset.replacementBaselines)
    ) {
      return reject(
        "Incomplete stored valuation dataset."
      );
    }

    if (
      dataset.sourceAccessAuthorized !== true ||
      dataset.retentionAuthorized !== true ||
      dataset.marketQualityPassed !== true
    ) {
      return reject(
        "Stored valuation authorization or quality is unverified."
      );
    }

    if (
      dataset.officialRulingsEnabled !== false ||
      dataset.readyForOfficialValuation !== false ||
      dataset.historicalCalibrationVerified !== false
    ) {
      return reject(
        "Unsupported official valuation state."
      );
    }

    const completedTime =
      Date.parse(raw.completedAt);

    const calculatedTime =
      Date.parse(dataset.calculatedAt);

    const nowTime =
      (context.now ?? new Date()).getTime();

    if (
      !Number.isFinite(completedTime) ||
      !Number.isFinite(calculatedTime) ||
      completedTime < calculatedTime ||
      completedTime > nowTime
    ) {
      return reject(
        "Invalid stored run completion timestamp."
      );
    }

    if (
      !Number.isInteger(raw.snapshotCount) ||
      raw.snapshotCount !== dataset.valuedPlayers ||
      dataset.valuedPlayers <
        BLTI_FALLBACK_POLICY.minimumValuedPlayers
    ) {
      return reject(
        "Stored snapshot count mismatch."
      );
    }

    for (const player of dataset.players) {
      if (
        !isObject(player) ||
        !isNonemptyString(player.marketPlayerId) ||
        !isNonemptyString(player.playerName) ||
        typeof player.marketValue !== "number" ||
        !Number.isFinite(player.marketValue) ||
        player.marketValue < 0 ||
        !Array.isArray(player.issues) ||
        !player.issues.every(
          issue => typeof issue === "string"
        )
      ) {
        return reject(
          "Malformed stored player valuation."
        );
      }

      if (
        player.officialValue !== null ||
        player.readyForOfficialValuation !== false ||
        player.historicalCalibrationVerified !== false
      ) {
        return reject(
          "Official player valuation is prohibited."
        );
      }
    }

    if (
      createBltiStorageRunKey(dataset) !== runKey
    ) {
      return reject(
        "Stored valuation fingerprint mismatch."
      );
    }

    const candidate: BltiFallbackCandidate = {
      dataset: structuredClone(dataset),

      origin: "stored",

      authorizationEvidence:
        raw.authorizationEvidence,
    };

    const assessment =
      assessBltiFallbackCandidate(
        candidate,
        context
      );

    if (!assessment.eligible) {
      return reject(
        ...assessment.issues
      );
    }

    return {
      candidate,

      rejection: null,
    };
  } catch {
    return reject(
      "Stored valuation record could not be validated."
    );
  }
}

export function validateBltiStoredDatasets(
  records: readonly unknown[],

  context: BltiFallbackContext
) {
  const candidates:
    BltiFallbackCandidate[] = [];

  const rejectedRecords:
    BltiReaderRejection[] = [];

  const seenKeys =
    new Set<string>();

  const fixedContext = {
    ...context,

    now:
      context.now ?? new Date(),
  };

  for (const record of records) {
    const inspected =
      inspectStoredRecord(
        record,
        fixedContext
      );

    if (inspected.rejection) {
      rejectedRecords.push(
        inspected.rejection
      );

      continue;
    }

    if (!inspected.candidate) {
      continue;
    }

    const key =
      createBltiStorageRunKey(
        inspected.candidate.dataset
      );

    if (seenKeys.has(key)) {
      rejectedRecords.push({
        runKey: key,

        issues: [
          "Duplicate stored valuation run.",
        ],
      });

      continue;
    }

    seenKeys.add(key);

    candidates.push(
      inspected.candidate
    );
  }

  return {
    candidates,

    rejectedRecords,

    selection:
      selectBltiValuationDataset(
        null,
        candidates,
        fixedContext
      ),
  };
}

export class BltiMemoryReaderAdapter
  implements BltiTestReaderAdapter {

  readonly environment = "test" as const;

  private records: unknown[];

  private failNext = false;

  constructor(
    records: readonly unknown[] = []
  ) {
    this.records =
      structuredClone([...records]);
  }

  simulateNextReadFailure() {
    this.failNext = true;
  }

  async loadCompletedDatasets(
    season: number,

    expectedWeek: number,

    limit: number
  ): Promise<unknown> {
    if (this.failNext) {
      this.failNext = false;

      throw new Error(
        "Simulated valuation reader failure."
      );
    }

    const records =
      this.records.filter(record => {
        if (
          !isObject(record) ||
          !isObject(record.dataset)
        ) {
          return true;
        }

        return (
          record.dataset.season === season &&
          typeof record.dataset.throughWeek === "number" &&
          record.dataset.throughWeek <= expectedWeek &&
          record.dataset.throughWeek >=
            Math.max(1, expectedWeek - 1)
        );
      });

    records.sort((a, b) => {
      if (
        !isObject(a) ||
        !isObject(b) ||
        !isObject(a.dataset) ||
        !isObject(b.dataset)
      ) {
        return 0;
      }

      return (
        Number(b.dataset.throughWeek) -
        Number(a.dataset.throughWeek)
      ) || (
        Date.parse(
          String(b.dataset.marketRetrievedAt)
        ) -
        Date.parse(
          String(a.dataset.marketRetrievedAt)
        )
      );
    });

    return structuredClone(
      records.slice(0, limit)
    );
  }
}

export async function readBltiTestValuations(
  adapter: BltiTestReaderAdapter,

  context: BltiFallbackContext,

  limit: number =
    BLTI_READER_POLICY.defaultRetrievedRuns
): Promise<BltiReaderResult> {
  const fixedContext = {
    ...context,

    now:
      context.now ?? new Date(),
  };

  function unavailable(
    status:
      | "blocked"
      | "failed"
      | "unavailable",

    issues: string[]
  ): BltiReaderResult {
    return {
      status,

      candidates: [],

      rejectedRecords: [],

      selection:
        selectBltiValuationDataset(
          null,
          [],
          fixedContext
        ),

      recordsRetrieved: 0,

      recordsAccepted: 0,

      productionDatabaseReads: 0,

      productionDatabaseWrites: 0,

      officialRulingsEnabled: false,

      issues,
    };
  }

  if (adapter.environment !== "test") {
    return unavailable(
      "blocked",
      [
        "Production valuation reads are disabled.",
      ]
    );
  }

  if (
    !validContext(fixedContext) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit >
      BLTI_READER_POLICY.maximumRetrievedRuns
  ) {
    return unavailable(
      "blocked",
      [
        "Invalid valuation retrieval request.",
      ]
    );
  }

  try {
    const records =
      await adapter.loadCompletedDatasets(
        fixedContext.season,
        fixedContext.expectedWeek,
        limit
      );

    if (
      !Array.isArray(records) ||
      records.length > limit
    ) {
      return unavailable(
        "failed",
        [
          "Invalid stored valuation response.",
        ]
      );
    }

    const validated =
      validateBltiStoredDatasets(
        records,
        fixedContext
      );

    return {
      status:
        validated.selection.status === "unavailable"
          ? "unavailable"
          : "available",

      ...validated,

      recordsRetrieved:
        records.length,

      recordsAccepted:
        validated.candidates.length,

      productionDatabaseReads: 0,

      productionDatabaseWrites: 0,

      officialRulingsEnabled: false,

      issues:
        validated.selection.issues,
    };
  } catch {
    return unavailable(
      "failed",
      [
        "Stored valuation retrieval failed.",
      ]
    );
  }
}