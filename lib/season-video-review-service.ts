
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "./season-video-final-review";

export const SEASON_VIDEO_SERVICE_POLICY =
  Object.freeze({
    verifiedRendererIntegration: false,
    verifiedCommissionerIntegration: false,
    verifiedPrivateStorage: false,
    approvalEnabled: false,
    publicationEnabled: false,
    automaticSpendingEnabled: false,
  });

export function getSeasonVideoServiceReadiness() {
  const access =
    getHistoricalAccessPolicy();

  const blockers: string[] = [];

  if (!access.documentaryProductionAllowed) {
    blockers.push(
      "Documentary production authorization required."
    );
  }

  if (!access.documentaryPublicationAllowed) {
    blockers.push(
      "Documentary publication authorization required."
    );
  }

  if (
    !SEASON_VIDEO_SERVICE_POLICY
      .verifiedRendererIntegration
  ) {
    blockers.push(
      "Production rendering integration requires verification."
    );
  }

  if (
    !SEASON_VIDEO_SERVICE_POLICY
      .verifiedCommissionerIntegration
  ) {
    blockers.push(
      "Authenticated commissioner integration required."
    );
  }

  if (
    !SEASON_VIDEO_SERVICE_POLICY
      .verifiedPrivateStorage
  ) {
    blockers.push(
      "Private video storage requires verification."
    );
  }

  const ready = blockers.length === 0;

  return {
    ready,
    blockers,

    approvalEnabled:
      ready &&
      SEASON_VIDEO_SERVICE_POLICY
        .approvalEnabled &&
      process.env.SEASON_VIDEO_APPROVAL ===
        "enabled",

    publicationEnabled:
      ready &&
      SEASON_VIDEO_SERVICE_POLICY
        .publicationEnabled &&
      process.env.SEASON_VIDEO_PUBLICATION ===
        "enabled",

    automaticSpendingEnabled: false,
  };
}

export async function approveSeasonVideo(
  client: SupabaseClient,
  request: {
    identity: SeasonVideoIdentity;
    commissionerId: string;
    commissionerAuthenticated: boolean;
  }
) {
  const result = (
    status: string,
    databaseWrites = 0
  ) => ({
    status,
    databaseWrites,
    published: false,
  });

  const readiness =
    getSeasonVideoServiceReadiness();

  if (!readiness.approvalEnabled) {
    return result("blocked");
  }

  if (
    request.commissionerAuthenticated !== true ||
    !request.commissionerId.trim() ||
    !validSeasonVideoIdentity(
      request.identity
    )
  ) {
    return result("invalid");
  }

  try {
    const identity = request.identity;

    const { data, error } =
      await client.rpc(
        "approve_season_video_revision",
        {
          p_season: identity.season,
          p_revision: identity.revision,

          p_source_fingerprint:
            identity.sourceFingerprint,

          p_video_fingerprint:
            identity.videoFingerprint,

          p_commissioner_id:
            request.commissionerId,
        }
      );

    if (error) {
      return result("failed");
    }

    if (data !== true) {
      return result("conflict");
    }

    return result("approved", 1);

  } catch {
    return result("failed");
  }
}
