
import {
  LEAGUE_START_YEAR,
  ACTIVE_MANAGERS,
} from "./league-managers";

import {
  fingerprintCareerRecords,
  type CareerRecordPayload,
} from "./career-record-snapshot";

export function verifyCareerRecordSnapshot(
  payload: CareerRecordPayload,
  fingerprint: string
) {
  const issues: string[] = [];

  if (payload.schemaVersion !== 1) {
    issues.push("Unsupported snapshot schema.");
  }

  if (payload.startSeason !== LEAGUE_START_YEAR) {
    issues.push("Incorrect historical starting season.");
  }

  if (
    !Number.isInteger(payload.throughSeason) ||
    payload.throughSeason < LEAGUE_START_YEAR ||
    payload.throughSeason > 2100
  ) {
    issues.push("Invalid historical ending season.");
  }

  const expectedSeasons =
    payload.throughSeason -
    LEAGUE_START_YEAR + 1;

  if (payload.seasonsVerified !== expectedSeasons) {
    issues.push("Historical season coverage mismatch.");
  }

  if (payload.coveragePercentage !== 100) {
    issues.push("Historical coverage is incomplete.");
  }

  if (
    !Number.isInteger(payload.matchupsVerified) ||
    payload.matchupsVerified <= 0
  ) {
    issues.push("Invalid verified matchup count.");
  }

  if (
    !Number.isInteger(payload.completedChampionships) ||
    payload.completedChampionships < 0 ||
    payload.completedChampionships > expectedSeasons
  ) {
    issues.push("Invalid completed championship count.");
  }

  if (
    !Number.isInteger(
      payload.excludedConsolationMatchups
    ) ||
    payload.excludedConsolationMatchups < 0
  ) {
    issues.push("Invalid consolation exclusion count.");
  }

  const records = payload.records;

  if (!records || typeof records !== "object") {
    issues.push("Career records are missing.");
  } else {
    if (records.gamesAnalyzed !== payload.matchupsVerified) {
      issues.push("Career matchup totals do not reconcile.");
    }

    if (!Array.isArray(records.managerProfiles)) {
      issues.push("Manager profiles are missing.");
    } else {
      const managerIds = records.managerProfiles.map(
        profile => profile.managerId
      );

      if (
        new Set(managerIds).size !== managerIds.length
      ) {
        issues.push("Duplicate manager profiles detected.");
      }

      for (const manager of ACTIVE_MANAGERS) {
        if (!managerIds.includes(manager.id)) {
          issues.push(
            `Missing manager profile: ${manager.id}.`
          );
        }
      }

      const activeIds = new Set<string>(
        ACTIVE_MANAGERS.map(manager => manager.id)
      );

      for (const id of managerIds) {
        if (!activeIds.has(id)) {
          issues.push(
            `Unexpected manager profile: ${id}.`
          );
        }
      }
    }
  }

  if (!/^[a-f0-9]{64}$/.test(fingerprint)) {
    issues.push("Invalid snapshot fingerprint.");
  } else {
    try {
      if (
        fingerprintCareerRecords(payload) !== fingerprint
      ) {
        issues.push("Snapshot fingerprint mismatch.");
      }
    } catch {
      issues.push("Snapshot fingerprint verification failed.");
    }
  }

  return {
    verified: issues.length === 0,
    issues: [...new Set(issues)],
    publicationAuthorized: false as const,
  };
}
