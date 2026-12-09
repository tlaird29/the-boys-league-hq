
import {
  createHash,
} from "node:crypto";

import type {
  ManagerTrophyArchive,
} from "./manager-trophy-refresh";

export type HistoricalAwardApproval = {

  season: number;

  revision: number;

  fingerprint: string;

  approvedAt: string;

  approvedBy: string;

  status: "approved" | "revoked";
};

function canonical(
  value: unknown
): string {

  if (Array.isArray(value)) {

    return "[" +
      value.map(canonical).join(",") +
      "]";
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {

    const object =
      value as Record<string, unknown>;

    return "{" +

      Object.keys(object)
        .sort()
        .map(key =>
          JSON.stringify(key) +
          ":" +
          canonical(object[key])
        )
        .join(",") +

      "}";
  }

  return JSON.stringify(value) ?? "null";
}

export function fingerprintAnnualAwardEdition(
  edition: unknown
): string {

  return createHash("sha256")
    .update(canonical(edition))
    .digest("hex");
}

export function verifyHistoricalAwardApprovals(
  archive: ManagerTrophyArchive,
  approvals: readonly HistoricalAwardApproval[],
  commissionerId: string,
  now: Date = new Date()
) {

  const issues: string[] = [];

  if (
    !commissionerId.trim() ||
    !Number.isFinite(now.getTime())
  ) {

    return {
      approved: false,
      issues: ["Invalid approval authority."],
    };
  }

  if (!archive.annual.length) {

    return {
      approved: false,
      issues: ["Annual award editions unavailable."],
    };
  }

  for (const entry of archive.annual) {

    const season =
      entry.edition.season;

    const fingerprint =
      fingerprintAnnualAwardEdition(
        entry.edition
      );

    const matching =
      approvals.filter(
        approval =>
          approval.season === season &&
          approval.revision === entry.revision
      );

    if (matching.length !== 1) {

      issues.push(
        `${season}: approval missing or ambiguous.`
      );

      continue;
    }

    const approval = matching[0];

    const approvedAt =
      Date.parse(approval.approvedAt);

    if (
      approval.status !== "approved" ||
      approval.approvedBy !== commissionerId ||
      approval.fingerprint !== fingerprint ||
      !Number.isFinite(approvedAt) ||
      approvedAt > now.getTime()
    ) {

      issues.push(
        `${season}: approval evidence is invalid.`
      );
    }
  }

  return {

    approved: issues.length === 0,

    issues,
  };
}
