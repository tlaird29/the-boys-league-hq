
import "server-only";

import {
  readBltiPlayerCatalog,
} from "./blti-player-catalog-reader";

import {
  reconcileBltiHubIdentities,
} from "./blti-hub-identity-reconciliation";

import {
  getBltiSnapshotAccess,
} from "./blti-unified-snapshot-store";

import {
  determineBltiValuationSeason,
} from "./blti-annual-season-policy";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

export const BLTI_IDENTITY_SERVICE_POLICY =
  Object.freeze({
    version: "1.0.0",
    crossProviderIdentityUseAuthorized: false,
    automaticIdentityStorageEnabled: false,
    nameMatchingEnabled: false,
    officialRulingsEnabled: false,
  });

export async function prepareBltiHubIdentities(
  snapshot: BltiUnifiedSnapshot
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    identities: [],
    unresolvedRosteredIds: [],
    persisted: false,
    officialRulingsEnabled: false,
  });

  const access = getBltiSnapshotAccess();

  const expectedSeason =
    determineBltiValuationSeason();

  if (
    !BLTI_IDENTITY_SERVICE_POLICY
      .crossProviderIdentityUseAuthorized ||
    !access.readAllowed ||
    access.season !== expectedSeason ||
    snapshot.season !== expectedSeason ||
    snapshot.leagueKey !== access.leagueKey ||
    !snapshot.sourceAuthorized ||
    !snapshot.publicationAuthorized ||
    !snapshot.rosterOwnershipVerified
  ) {
    return unavailable(
      "Authorized league identity reconciliation is pending."
    );
  }

  const catalog = await readBltiPlayerCatalog();

  if (
    catalog.status !== "ready" ||
    !catalog.retrievedAt
  ) {
    return unavailable(
      "A fresh independent NFL player catalog is required."
    );
  }

  const result = reconcileBltiHubIdentities({
    snapshot,
    catalog: catalog.players,
    catalogRetrievedAt: catalog.retrievedAt,
    expectedSeason,
    expectedLeagueKey: access.leagueKey,
    authorized: true,
  });

  return {
    ...result,
    persisted: false,
    officialRulingsEnabled: false,
  };
}
