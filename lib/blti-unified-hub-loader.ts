
import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

import {
  getBltiSnapshotAccess,
  readLatestBltiSnapshot,
} from "./blti-unified-snapshot-store";

export const BLTI_HUB_ACCESS_POLICY =
  Object.freeze({
    version: "1.1.0",

    authorizedProviderIntegration: false,

    authorizedSnapshotReader: false,

    publicValuationsEnabled: false,

    officialRulingsEnabled: false,

    fictionalFallbackEnabled: false,
  });

export type BltiHubLoadResult =
  | {
      status: "ready";
      snapshot: BltiUnifiedSnapshot;
      expectedSeason: number;
    }
  | {
      status: "unavailable";
      snapshot: null;
      reason: string;
    };

function unavailable(
  reason: string
): BltiHubLoadResult {
  return {
    status: "unavailable",
    snapshot: null,
    reason,
  };
}

export async function loadBltiHubSnapshot():
  Promise<BltiHubLoadResult> {

  const access =
    getBltiSnapshotAccess();

  if (
    !BLTI_HUB_ACCESS_POLICY
      .authorizedProviderIntegration ||
    !BLTI_HUB_ACCESS_POLICY
      .authorizedSnapshotReader ||
    !BLTI_HUB_ACCESS_POLICY
      .publicValuationsEnabled ||
    !access.readAllowed
  ) {
    return unavailable(
      "Verified live BLTI valuations are not yet available."
    );
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL
      ?.trim();

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY
      ?.trim();

  if (!url || !key) {
    return unavailable(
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
              signal:
                init?.signal ??
                AbortSignal.timeout(10000),
            }),
        },
      }
    );

    const snapshot =
      await readLatestBltiSnapshot(
        client
      );

    if (!snapshot) {
      return unavailable(
        "No fresh verified valuation snapshot is available."
      );
    }

    return {
      status: "ready",
      snapshot,
      expectedSeason: access.season,
    };

  } catch {
    return unavailable(
      "Unable to retrieve verified player valuations."
    );
  }
}
