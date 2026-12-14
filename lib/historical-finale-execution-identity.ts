
import { createHash } from "node:crypto";

import {
  validFinaleSeason,
} from "./historical-finale-policy";

import type {
  HistoricalFinaleAction,
} from "./historical-finale-queue";

export const HISTORICAL_FINALE_ACTIONS = [
  "generate-awards",
  "publish-approved-awards",
  "prepare-archive",
  "produce-documentary",
  "publish-approved-documentary",
] as const;

export type HistoricalFinaleExecutionIdentity = {
  season: number;
  action: HistoricalFinaleAction;
  inputRevision: string;
};

export function validHistoricalFinaleIdentity(
  identity: HistoricalFinaleExecutionIdentity
): boolean {
  return (
    validFinaleSeason(identity.season) &&
    HISTORICAL_FINALE_ACTIONS.includes(
      identity.action
    ) &&
    typeof identity.inputRevision === "string" &&
    identity.inputRevision.trim().length > 0 &&
    identity.inputRevision.length <= 200 &&
    identity.inputRevision ===
      identity.inputRevision.trim()
  );
}

export function historicalFinaleExecutionKey(
  identity: HistoricalFinaleExecutionIdentity
): string {

  if (!validHistoricalFinaleIdentity(identity)) {
    throw new Error(
      "Invalid historical finale execution identity."
    );
  }

  return createHash("sha256")
    .update(
      JSON.stringify([
        "historical-finale-v1",
        identity.season,
        identity.action,
        identity.inputRevision,
      ])
    )
    .digest("hex");
}

export function historicalFinaleRevision(
  references: readonly string[]
): string {

  if (
    references.length === 0 ||
    references.length > 20 ||
    references.some(
      reference =>
        typeof reference !== "string" ||
        reference.trim().length === 0 ||
        reference.length > 500
    )
  ) {
    throw new Error(
      "Invalid historical finale source revisions."
    );
  }

  return createHash("sha256")
    .update(JSON.stringify(references))
    .digest("hex");
}
