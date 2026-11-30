import {
  prepareBltiStorage,
} from "./blti-valuation-storage";

import type {
  BltiStorageDataset,
  BltiStorageAuthorization,
  BltiStoragePlayer,
  BltiStorageIdentifier,
  BltiStorageSnapshot,
  BltiStorageRun,
} from "./blti-valuation-storage";

export const BLTI_WRITER_POLICY = {
  version: "1.0.0",
  testWritesEnabled: true,
  productionWritesEnabled: false,
  requireAtomicTransaction: true,
  officialRulingsEnabled: false,
} as const;

export type BltiCompletedRun =
  Omit<BltiStorageRun, "status"> & {
    status: "complete";
    completed_at: string;
  };

export type BltiWriteBundle = {
  run: BltiCompletedRun;
  players: BltiStoragePlayer[];
  identifiers: BltiStorageIdentifier[];
  snapshots: BltiStorageSnapshot[];
};

export type BltiAdapterResult = {
  status: "written" | "duplicate";
  runKey: string;
  snapshotCount: number;
};

export interface BltiTestStorageAdapter {
  environment: "test";

  atomicWrite(
    bundle: BltiWriteBundle
  ): Promise<BltiAdapterResult>;
}

export type BltiWriteResult = {
  status:
    | "test-written"
    | "duplicate"
    | "blocked"
    | "failed";

  runKey: string | null;

  snapshotCount: number;

  testSnapshotsWritten: number;

  productionDatabaseWrites: 0;

  officialRulingsEnabled: false;

  issues: string[];
};

function blocked(
  issues: string[]
): BltiWriteResult {
  return {
    status: "blocked",
    runKey: null,
    snapshotCount: 0,
    testSnapshotsWritten: 0,
    productionDatabaseWrites: 0,
    officialRulingsEnabled: false,
    issues,
  };
}

export class BltiMemoryStorageAdapter
  implements BltiTestStorageAdapter {

  readonly environment = "test" as const;

  private runs =
    new Map<string, BltiWriteBundle>();

  private failNext = false;

  simulateNextWriteFailure() {
    this.failNext = true;
  }

  getRunCount() {
    return this.runs.size;
  }

  getSnapshotCount() {
    return [...this.runs.values()]
      .reduce(
        (total, bundle) =>
          total + bundle.snapshots.length,
        0
      );
  }

  getRun(
    runKey: string
  ): BltiWriteBundle | null {
    const bundle =
      this.runs.get(runKey);

    return bundle
      ? structuredClone(bundle)
      : null;
  }

  async atomicWrite(
    bundle: BltiWriteBundle
  ): Promise<BltiAdapterResult> {
    const runKey =
      bundle.run.run_key;

    const existing =
      this.runs.get(runKey);

    if (existing) {
      return {
        status: "duplicate",
        runKey,
        snapshotCount:
          existing.snapshots.length,
      };
    }

    const staged =
      structuredClone(bundle);

    if (
      staged.run.status !== "complete" ||
      staged.snapshots.length !==
        staged.run.valued_players ||
      staged.players.length !==
        staged.snapshots.length ||
      staged.identifiers.length !==
        staged.snapshots.length
    ) {
      throw new Error(
        "Incomplete valuation transaction."
      );
    }

    const playerIds =
      new Set(
        staged.players.map(
          player => player.nflverse_player_id
        )
      );

    const identifierIds =
      new Set(
        staged.identifiers.map(
          identifier =>
            identifier.nflversePlayerId
        )
      );

    const snapshotIds =
      new Set(
        staged.snapshots.map(
          snapshot =>
            snapshot.nflversePlayerId
        )
      );

    if (
      playerIds.size !==
        staged.players.length ||
      identifierIds.size !==
        staged.identifiers.length ||
      snapshotIds.size !==
        staged.snapshots.length
    ) {
      throw new Error(
        "Duplicate player transaction records."
      );
    }

    for (const id of snapshotIds) {
      if (
        !playerIds.has(id) ||
        !identifierIds.has(id)
      ) {
        throw new Error(
          "Unresolved player transaction reference."
        );
      }
    }

    if (
      staged.snapshots.some(
        snapshot =>
          snapshot.official_value !== null ||
          snapshot.ready_for_official_valuation
      )
    ) {
      throw new Error(
        "Official valuation storage is disabled."
      );
    }

    if (
      staged.run.official_rulings_enabled ||
      staged.run.historical_calibration_verified
    ) {
      throw new Error(
        "Unsupported production valuation flags."
      );
    }

    if (this.failNext) {
      this.failNext = false;

      throw new Error(
        "Simulated atomic transaction failure."
      );
    }

    this.runs.set(
      runKey,
      staged
    );

    return {
      status: "written",
      runKey,
      snapshotCount:
        staged.snapshots.length,
    };
  }
}

export async function writeBltiTestValuations(
  dataset: BltiStorageDataset,

  authorization: BltiStorageAuthorization,

  adapter: BltiTestStorageAdapter,

  now = new Date()
): Promise<BltiWriteResult> {
  if (
    adapter.environment !== "test"
  ) {
    return blocked([
      "Production database writes are disabled.",
    ]);
  }

  let runKey: string | null = null;

  try {
    const prepared =
      prepareBltiStorage(
        dataset,
        authorization,
        now
      );

    if (
      prepared.status !== "prepared" ||
      !prepared.run
    ) {
      return blocked(
        prepared.eligibility.issues
      );
    }

    runKey =
      prepared.run.run_key;

    const bundle: BltiWriteBundle = {
      run: {
        ...prepared.run,
        status: "complete",
        completed_at:
          now.toISOString(),
      },

      players:
        prepared.players,

      identifiers:
        prepared.identifiers,

      snapshots:
        prepared.snapshots,
    };

    const result =
      await adapter.atomicWrite(
        bundle
      );

    if (
      result.runKey !== runKey ||
      result.snapshotCount !==
        bundle.snapshots.length
    ) {
      throw new Error(
        "Unexpected transaction result."
      );
    }

    return {
      status:
        result.status === "written"
          ? "test-written"
          : "duplicate",

      runKey,

      snapshotCount:
        result.snapshotCount,

      testSnapshotsWritten:
        result.status === "written"
          ? result.snapshotCount
          : 0,

      productionDatabaseWrites: 0,

      officialRulingsEnabled: false,

      issues: [],
    };
  } catch {
    return {
      status: "failed",

      runKey,

      snapshotCount: 0,

      testSnapshotsWritten: 0,

      productionDatabaseWrites: 0,

      officialRulingsEnabled: false,

      issues: [
        "Valuation test transaction failed.",
      ],
    };
  }
}