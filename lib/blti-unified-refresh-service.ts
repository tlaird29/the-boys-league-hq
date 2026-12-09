
import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  getBltiProviderReadiness,
} from "./blti-provider-registry";

import {
  getBltiSnapshotAccess,
  storeBltiUnifiedSnapshot,
} from "./blti-unified-snapshot-store";

import {
  createBltiExecutionStore,
} from "./blti-unified-execution-store";

import {
  coordinateBltiRefresh,
  type BltiRefreshCandidate,
} from "./blti-unified-refresh-coordinator";

import type {
  BltiRefreshCalendar,
} from "./blti-unified-refresh-schedule";

export const BLTI_EXECUTION_READINESS =
  Object.freeze({
    version: "1.0.0",
    providerAdaptersVerified: false,
    automaticLeagueDiscoveryVerified: false,
    durableExecutionImplemented: true,
    atomicSnapshotFinalizationVerified: false,
    automaticExecutionEnabled: false,
    officialRulingsEnabled: false,
  });

export type BltiProductionLoader = {
  loadCalendar:
    () => Promise<BltiRefreshCalendar>;

  loadCandidate:
    () => Promise<BltiRefreshCandidate>;
};

export function getBltiExecutionReadiness() {
  const providers =
    getBltiProviderReadiness();

  const access =
    getBltiSnapshotAccess();

  const blockers = [
    ...providers.issues,
  ];

  if (!access.writeAllowed) {
    blockers.push(
      "Authorized snapshot storage is disabled."
    );
  }

  if (
    !BLTI_EXECUTION_READINESS
      .providerAdaptersVerified
  ) {
    blockers.push(
      "Live provider adapters require verification."
    );
  }

  if (
    !BLTI_EXECUTION_READINESS
      .automaticLeagueDiscoveryVerified
  ) {
    blockers.push(
      "Automatic league discovery requires verification."
    );
  }

  if (
    !BLTI_EXECUTION_READINESS
      .atomicSnapshotFinalizationVerified
  ) {
    blockers.push(
      "Atomic snapshot finalization requires verification."
    );
  }

  if (
    !BLTI_EXECUTION_READINESS
      .automaticExecutionEnabled ||
    process.env.BLTI_UNIFIED_REFRESH !==
      "enabled"
  ) {
    blockers.push(
      "Automatic execution is disabled."
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
    providers,
    officialRulingsEnabled: false,
  };
}

export async function runBltiUnifiedRefresh(
  loader?: BltiProductionLoader
) {
  const readiness =
    getBltiExecutionReadiness();

  const result = (
    status: string,
    reason: string
  ) => ({
    status,
    reason,
    databaseWrites: 0,
    valuedPlayers: 0,
    officialRulingsEnabled: false,
  });

  if (!readiness.ready) {
    return result(
      "blocked",
      readiness.blockers.join(" ")
    );
  }

  if (!loader) {
    return result(
      "blocked",
      "Verified production loader is unavailable."
    );
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL
      ?.trim();

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY
      ?.trim();

  if (!url || !key) {
    return result(
      "blocked",
      "Valuation storage is not configured."
    );
  }

  try {
    const client = createClient(
      url,
      key,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },

        global: {
          fetch: (input, init) =>
            fetch(input, {
              ...init,
              cache: "no-store",
              signal: AbortSignal.any([
                AbortSignal.timeout(10000),
                ...(init?.signal
                  ? [init.signal]
                  : []),
              ]),
            }),
        },
      }
    );

    const access =
      getBltiSnapshotAccess();

    const calendar =
      await loader.loadCalendar();

    if (
      !calendar.verified ||
      calendar.season !== access.season
    ) {
      return result(
        "blocked",
        "Current league season is unverified."
      );
    }

    const execution =
      createBltiExecutionStore(client);

    const lastSuccessfulRefresh =
      await execution.lastSuccessfulRefresh(
        calendar.season
      );

    return await coordinateBltiRefresh({
      executionEnabled: true,

      storageAuthorized:
        access.writeAllowed,

      calendar,

      lastSuccessfulRefresh,

      claim: execution.claim,

      loadCandidate:
        loader.loadCandidate,

      storeSnapshot: snapshot =>
        storeBltiUnifiedSnapshot(
          client,
          snapshot
        ),

      finish: execution.finish,
    });

  } catch {
    return result(
      "failed",
      "Unified valuation execution failed."
    );
  }
}
