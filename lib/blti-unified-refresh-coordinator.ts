
import {
  authorizedBltiProvider,
  getBltiProviderReadiness,
  BLTI_PROVIDER_REGISTRY,
  type BltiProvider,
} from "./blti-provider-registry";

import {
  evaluateBltiRefreshSchedule,
  type BltiRefreshCalendar,
} from "./blti-unified-refresh-schedule";

import {
  buildBltiUnifiedPipeline,
  type BltiUnifiedInput,
} from "./blti-unified-pipeline";

import {
  buildBltiUnifiedSnapshot,
  type BltiLeagueSnapshotEvidence,
} from "./blti-unified-snapshot-builder";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

export type BltiRefreshCandidate = {
  input: BltiUnifiedInput;
  league: BltiLeagueSnapshotEvidence;
};

export type BltiRefreshDependencies = {
  executionEnabled: boolean;
  storageAuthorized: boolean;
  calendar: BltiRefreshCalendar;
  lastSuccessfulRefresh: string | null;
  registry?: readonly BltiProvider[];

  claim: (
    key: string
  ) => Promise<boolean>;

  loadCandidate:
    () => Promise<BltiRefreshCandidate>;

  storeSnapshot: (
    snapshot: BltiUnifiedSnapshot
  ) => Promise<{
    status: string;
    databaseWrites: number;
  }>;

  finish: (
    key: string,
    successful: boolean
  ) => Promise<void>;
};

export async function coordinateBltiRefresh(
  dependencies: BltiRefreshDependencies,
  now = new Date()
) {
  const result = (
    status: string,
    reason: string,
    databaseWrites = 0,
    valuedPlayers = 0
  ) => ({
    status,
    reason,
    databaseWrites,
    valuedPlayers,
    officialRulingsEnabled: false,
  });

  if (
    !dependencies.executionEnabled ||
    !dependencies.storageAuthorized
  ) {
    return result(
      "blocked",
      "Automatic valuation processing is disabled."
    );
  }

  const registry =
    dependencies.registry ??
    BLTI_PROVIDER_REGISTRY;

  const readiness =
    getBltiProviderReadiness(registry);

  if (!readiness.ready) {
    return result(
      "blocked",
      readiness.issues.join(" ")
    );
  }

  const schedule =
    evaluateBltiRefreshSchedule(
      dependencies.calendar,
      dependencies.lastSuccessfulRefresh,
      now
    );

  if (!schedule.due) {
    return result(
      "not-due",
      schedule.reason
    );
  }

  const key =
    `blti-${schedule.season}-${schedule.localDate}`;

  let claimed = false;
  let successful = false;
  let writes = 0;
  let valuedPlayers = 0;

  try {
    claimed =
      await dependencies.claim(key);

    if (!claimed) {
      return result(
        "already-running",
        "Refresh already claimed."
      );
    }

    const candidate =
      await dependencies.loadCandidate();

    const offensive =
      candidate.input.offensive;

    if (
      offensive.pool.season !==
        schedule.season ||
      offensive.throughWeek !==
        dependencies.calendar.throughWeek ||
      offensive.finalWeek !==
        dependencies.calendar.finalWeek
    ) {
      return result(
        "blocked",
        "Candidate does not match the verified season calendar."
      );
    }

    const rankings =
      offensive.rankings.filter(row => {
        const provider =
          authorizedBltiProvider(
            row.source,
            "market",
            registry
          );

        return (
          provider !== null &&
          provider.independenceGroup ===
            row.independenceGroup
        );
      });

    const projections =
      offensive.projections.filter(row => {
        const provider =
          authorizedBltiProvider(
            row.source,
            "projection",
            registry
          );

        return (
          provider !== null &&
          provider.independenceGroup ===
            row.independenceGroup
        );
      });

    const specialEvidence =
      candidate.input.specialEvidence.map(
        evidence => ({
          ...evidence,

          projections:
            evidence.projections.filter(row => {
              const provider =
                authorizedBltiProvider(
                  row.source,
                  "projection",
                  registry
                );

              return (
                provider !== null &&
                provider.independenceGroup ===
                  row.independenceGroup
              );
            }),
        })
      );

    const calculation =
      buildBltiUnifiedPipeline({
        ...candidate.input,

        offensive: {
          ...offensive,
          rankings,
          projections,
          now: now.getTime(),
        },

        specialEvidence,
      });

    const built =
      buildBltiUnifiedSnapshot(
        calculation,
        candidate.league,
        now.getTime()
      );

    if (
      built.status !== "ready" ||
      !built.snapshot
    ) {
      return result(
        "insufficient-data",
        built.reason ??
          "Snapshot validation failed."
      );
    }

    valuedPlayers =
      calculation.valuedPlayers;

    const stored =
      await dependencies.storeSnapshot(
        built.snapshot
      );

    writes =
      stored.databaseWrites;

    successful =
      stored.status === "stored" &&
      writes === 1;

    if (!successful) {
      return result(
        "storage-failed",
        "Verified snapshot could not be stored.",
        writes,
        valuedPlayers
      );
    }

    return result(
      "completed",
      "Current-season valuation snapshot stored.",
      writes,
      valuedPlayers
    );

  } catch {
    return result(
      "failed",
      "Valuation refresh failed.",
      writes,
      valuedPlayers
    );

  } finally {
    if (claimed) {
      try {
        await dependencies.finish(
          key,
          successful
        );
      } catch {
        // The durable execution adapter must
        // recover expired claims independently.
      }
    }
  }
}
