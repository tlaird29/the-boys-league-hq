
import {
  createHash,
} from "node:crypto";

import {
  validateBltiUnifiedSnapshot,
  type BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

export const BLTI_UNIFIED_FORMULA_VERSION =
  "3.0.0";

export type BltiStoredSnapshot = {
  snapshot_id: string;
  season: number;
  league_key: string;
  through_week: number;
  calculated_at: string;
  formula_version: string;
  source_authorization_reference: string;
  payload: unknown;
  payload_hash: string;
};

function canonicalize(
  value: unknown
): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    const row =
      value as Record<string, unknown>;

    return Object.fromEntries(
      Object.keys(row)
        .sort()
        .map(key => [
          key,
          canonicalize(row[key]),
        ])
    );
  }

  return value;
}

export function hashBltiSnapshot(
  snapshot: unknown
): string {
  return createHash("sha256")
    .update(
      JSON.stringify(
        canonicalize(snapshot)
      )
    )
    .digest("hex");
}

export function prepareBltiSnapshotRecord(
  snapshot: BltiUnifiedSnapshot,
  authorizationReference: string,
  now = Date.now()
): BltiStoredSnapshot {
  const validation =
    validateBltiUnifiedSnapshot(
      snapshot,
      snapshot.season,
      now
    );

  if (
    !validation.valid ||
    !authorizationReference.trim()
  ) {
    throw new Error(
      "Snapshot cannot be prepared for storage."
    );
  }

  return {
    snapshot_id: snapshot.snapshotId,
    season: snapshot.season,
    league_key: snapshot.leagueKey,
    through_week: snapshot.throughWeek,
    calculated_at: snapshot.calculatedAt,

    formula_version:
      BLTI_UNIFIED_FORMULA_VERSION,

    source_authorization_reference:
      authorizationReference,

    payload: snapshot,

    payload_hash:
      hashBltiSnapshot(snapshot),
  };
}

export function verifyBltiStoredSnapshot(
  record: BltiStoredSnapshot,
  expectedSeason: number,
  expectedLeagueKey: string,
  expectedAuthorizationReference: string,
  now = Date.now()
): BltiUnifiedSnapshot | null {
  try {
    if (
      !expectedAuthorizationReference.trim() ||
      record.source_authorization_reference !==
        expectedAuthorizationReference ||
      record.formula_version !==
        BLTI_UNIFIED_FORMULA_VERSION ||
      record.season !== expectedSeason ||
      record.league_key !== expectedLeagueKey ||
      record.payload_hash !==
        hashBltiSnapshot(record.payload)
    ) {
      return null;
    }

    const snapshot =
      record.payload as BltiUnifiedSnapshot;

    if (
      snapshot.snapshotId !==
        record.snapshot_id ||
      snapshot.season !== record.season ||
      snapshot.leagueKey !== record.league_key ||
      snapshot.throughWeek !==
        record.through_week ||
      Date.parse(snapshot.calculatedAt) !==
        Date.parse(record.calculated_at)
    ) {
      return null;
    }

    const validation =
      validateBltiUnifiedSnapshot(
        snapshot,
        expectedSeason,
        now
      );

    return validation.valid
      ? snapshot
      : null;

  } catch {
    return null;
  }
}
