
import {
  evaluateHistoricalRecordAuthorization,
  type HistoricalRecordPermissions,
} from "./historical-record-authorization";

import {
  adaptCareerRecordPublication,
} from "./career-record-publication-adapter";

import type {
  CareerRecordPayload,
} from "./career-record-snapshot";

import type {
  LeagueDataSnapshot,
} from "./league-data-provider";

export type CareerRecordDatabaseLoader =
  () => Promise<unknown>;

export type CareerRecordDatabaseResult = {
  status:
    | "authorization-required"
    | "awaiting-data"
    | "needs-review"
    | "verified";

  snapshot: LeagueDataSnapshot | null;
  issues: string[];
  databaseReads: number;
  databaseWrites: 0;
};

function isObject(
  value: unknown
): value is Record<string, unknown> {

  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validTimestamp(
  value: unknown
): value is string {

  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    Number.isFinite(Date.parse(value))
  );
}

export async function readCareerRecordDatabase(
  permissions: HistoricalRecordPermissions,
  loader?: CareerRecordDatabaseLoader
): Promise<CareerRecordDatabaseResult> {

  let databaseReads = 0;

  function unavailable(
    status:
      | "authorization-required"
      | "awaiting-data"
      | "needs-review",

    issues: string[]
  ): CareerRecordDatabaseResult {

    return {
      status,
      snapshot: null,
      issues,
      databaseReads,
      databaseWrites: 0,
    };
  }

  const authorization =
    evaluateHistoricalRecordAuthorization(
      permissions
    );

  if (!authorization.publicationAllowed) {
    return unavailable(
      "authorization-required",
      authorization.publicationIssues
    );
  }

  if (!loader) {
    return unavailable(
      "awaiting-data",
      ["Trusted database reader is unavailable."]
    );
  }

  try {

    databaseReads++;

    const response = await loader();

    if (response === null) {
      return unavailable(
        "awaiting-data",
        ["No published career snapshot is available."]
      );
    }

    if (!isObject(response)) {
      return unavailable(
        "needs-review",
        ["Invalid database response."]
      );
    }

    if (
      typeof response.revision !== "number" ||
      !Number.isSafeInteger(response.revision) ||
      response.revision <= 0
    ) {
      return unavailable(
        "needs-review",
        ["Invalid career snapshot revision."]
      );
    }

    if (
      response.source !== "yahoo" ||
      response.status !== "published" ||
      response.commissionerApproved !== true
    ) {
      return unavailable(
        "needs-review",
        ["Snapshot publication evidence is incomplete."]
      );
    }

    if (
      !validTimestamp(response.verifiedAt) ||
      !validTimestamp(response.publishedAt) ||
      Date.parse(response.publishedAt) <
        Date.parse(response.verifiedAt)
    ) {
      return unavailable(
        "needs-review",
        ["Invalid snapshot publication timestamps."]
      );
    }

    if (
      typeof response.authorizationReference !==
        "string" ||
      !response.authorizationReference.trim()
    ) {
      return unavailable(
        "needs-review",
        ["Snapshot authorization evidence is missing."]
      );
    }

    if (
      typeof response.fingerprint !== "string" ||
      !isObject(response.payload) ||
      !isObject(response.payload.records)
    ) {
      return unavailable(
        "needs-review",
        ["Snapshot payload is incomplete."]
      );
    }

    const payload =
      response.payload as unknown as CareerRecordPayload;

    const snapshot =
      adaptCareerRecordPublication({

        permissions,

        payload,

        fingerprint: response.fingerprint,

        source: "yahoo",

        status: "published",

        commissionerApproved: true,

        authorizationReference:
          response.authorizationReference,
      });

    if (!snapshot) {
      return unavailable(
        "needs-review",
        ["Historical snapshot verification failed."]
      );
    }

    return {
      status: "verified",
      snapshot,
      issues: [],
      databaseReads,
      databaseWrites: 0,
    };

  } catch {

    return unavailable(
      "needs-review",
      ["Historical database verification could not be completed."]
    );
  }
}
