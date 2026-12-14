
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

import {
  determineBltiValuationSeason,
  verifyBltiSeasonSnapshot,
} from "./blti-annual-season-policy";

import {
  readBltiValuationSnapshot,
} from "./blti-valuation-snapshot-reader";

import {
  readBltiHubIdentities,
} from "./blti-hub-identity-reader";

import {
  integrateBltiHubValuations,
} from "./blti-hub-valuation-integration";

export const BLTI_HUB_ACCESS_POLICY =
  Object.freeze({
    version: "1.3.0",
    authorizedProviderIntegration: false,
    authorizedSnapshotReader: false,
    publicValuationsEnabled: false,
    independentValuationPublicationAuthorized: false,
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
    !BLTI_HUB_ACCESS_POLICY
      .independentValuationPublicationAuthorized ||
    !access.readAllowed
  ) {
    return unavailable(
      "Verified live BLTI valuations are not yet available."
    );
  }

  const expectedSeason =
    determineBltiValuationSeason();

  if (access.season !== expectedSeason) {
    return unavailable(
      "Current-season league configuration is pending."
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

    const leagueSnapshot =
      await readLatestBltiSnapshot(client);

    if (!leagueSnapshot) {
      return unavailable(
        "No fresh verified valuation snapshot is available."
      );
    }

    const seasonValidation =
      verifyBltiSeasonSnapshot(
        leagueSnapshot
      );

    if (!seasonValidation.valid) {
      return unavailable(
        "Current-season valuations are pending. Previous-season grades will not be reused."
      );
    }

    const [
      valuations,
      identities,
    ] = await Promise.all([
      readBltiValuationSnapshot(),

      readBltiHubIdentities(client, {
        season: expectedSeason,
        leagueKey: access.leagueKey,
        authorizationReference:
          access.authorizationReference,
        authorized: access.readAllowed,
      }),
    ]);

    if (
      valuations.status !== "experimental"
    ) {
      return unavailable(
        "Current independent player valuations are unavailable."
      );
    }

    if (!identities) {
      return unavailable(
        "Verified player identity mapping is unavailable."
      );
    }

    const integrated =
      integrateBltiHubValuations({
        leagueSnapshot,

        valuations: {
          season: valuations.season,
          throughWeek: valuations.throughWeek,
          calculatedAt:
            valuations.calculatedAt,
          players: valuations.players,
        },

        identities,
        expectedSeason,

        providerPublicationAuthorized:
          BLTI_HUB_ACCESS_POLICY
            .independentValuationPublicationAuthorized,
      });

    if (
      integrated.status !== "ready" ||
      !integrated.snapshot
    ) {
      return unavailable(
        integrated.reason ??
          "Integrated valuation evidence is unavailable."
      );
    }

    return {
      status: "ready",
      snapshot: integrated.snapshot,
      expectedSeason,
    };

  } catch {
    return unavailable(
      "Unable to retrieve verified player valuations."
    );
  }
}
