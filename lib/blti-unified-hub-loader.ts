
import "server-only";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

export const BLTI_HUB_ACCESS_POLICY =
  Object.freeze({
    version: "1.0.0",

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

export async function loadBltiHubSnapshot():
  Promise<BltiHubLoadResult> {

  // Production activation requires a
  // verified server-side snapshot reader.
  // Never substitute demo values.

  return {
    status: "unavailable",

    snapshot: null,

    reason:
      "Verified live BLTI valuations are not yet available.",
  };
}
