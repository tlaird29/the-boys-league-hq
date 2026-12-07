
import {
  createHash,
} from "node:crypto";

import {
  LEAGUE_START_YEAR,
} from "./league-managers";

import {
  evaluateHistoricalStorage,
  type HistoricalStorageReviewInput,
} from "./historical-storage-eligibility";

import type {
  processHistoricalLeague,
} from "./historical-processing";

type CareerRecords =
  NonNullable<
    ReturnType<
      typeof processHistoricalLeague
    >["records"]
  >;

export const CAREER_RECORD_POLICY = {

  schemaVersion: 1,

  productionWritesEnabled: false,

  automaticPublicationEnabled: false,

} as const;

export type CareerRecordPayload = {

  schemaVersion: 1;

  startSeason: number;

  throughSeason: number;

  seasonsVerified: number;

  matchupsVerified: number;

  completedChampionships: number;

  excludedConsolationMatchups: number;

  coveragePercentage: number;

  records: CareerRecords;
};

export type CareerRecordPreparationResult = {

  prepared: boolean;

  status:
    | "authorization-required"
    | "source-unverified"
    | "needs-review"
    | "prepared";

  issues: string[];

  payload: CareerRecordPayload | null;

  fingerprint: string | null;

  databaseWrites: 0;

  publicationAuthorized: false;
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

    const object =
      value as Record<string, unknown>;

    return Object.fromEntries(

      Object.keys(object)
        .sort()
        .map(key => [
          key,
          canonicalize(object[key]),
        ])
    );
  }

  return value;
}

export function fingerprintCareerRecords(
  payload: CareerRecordPayload
): string {

  return createHash("sha256")

    .update(
      JSON.stringify(
        canonicalize(payload)
      )
    )

    .digest("hex");
}

export function prepareCareerRecordSnapshot(
  input: HistoricalStorageReviewInput
): CareerRecordPreparationResult {

  function blocked(

    status:
      | "authorization-required"
      | "source-unverified"
      | "needs-review",

    issues: string[]

  ): CareerRecordPreparationResult {

    return {

      prepared: false,

      status,

      issues,

      payload: null,

      fingerprint: null,

      databaseWrites: 0,

      publicationAuthorized: false,
    };
  }

  const review =
    evaluateHistoricalStorage(input);

  if (!review.eligible) {

    return blocked(

      review.status === "eligible"
        ? "needs-review"
        : review.status,

      review.issues
    );
  }

  const processing =
    input.reconciliation.processing;

  const pipeline =
    processing?.pipeline;

  const records =
    processing?.records;

  if (
    !pipeline ||
    !records ||
    !pipeline.verified
  ) {
    return blocked(
      "needs-review",
      [
        "Verified career records are required.",
      ]
    );
  }

  if (
    Object.keys(records).length === 0
  ) {
    return blocked(
      "needs-review",
      [
        "Career records cannot be empty.",
      ]
    );
  }

  const maximumChampionships =
    input.throughSeason -
    LEAGUE_START_YEAR + 1;

  if (
    !Number.isInteger(
      pipeline.completedChampionships
    ) ||
    pipeline.completedChampionships < 0 ||
    pipeline.completedChampionships >
      maximumChampionships
  ) {
    return blocked(
      "needs-review",
      [
        "Invalid completed championship count.",
      ]
    );
  }

  if (
    !Number.isInteger(
      pipeline.excludedConsolationMatchups
    ) ||
    pipeline.excludedConsolationMatchups < 0
  ) {
    return blocked(
      "needs-review",
      [
        "Invalid excluded consolation matchup count.",
      ]
    );
  }

  try {

    const payload:
      CareerRecordPayload = {

      schemaVersion:
        CAREER_RECORD_POLICY.schemaVersion,

      startSeason:
        LEAGUE_START_YEAR,

      throughSeason:
        input.throughSeason,

      seasonsVerified:
        pipeline.seasonsVerified,

      matchupsVerified:
        pipeline.matchupsVerified,

      completedChampionships:
        pipeline.completedChampionships,

      excludedConsolationMatchups:
        pipeline.excludedConsolationMatchups,

      coveragePercentage:
        pipeline.coveragePercentage,

      records:
        structuredClone(records),
    };

    return {

      prepared: true,

      status: "prepared",

      issues: [],

      payload,

      fingerprint:
        fingerprintCareerRecords(payload),

      databaseWrites: 0,

      publicationAuthorized: false,
    };

  } catch {

    return blocked(
      "needs-review",
      [
        "Career record snapshot preparation failed.",
      ]
    );
  }
}
