import "server-only";

import { createHash } from "node:crypto";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  createServerClient,
} from "@supabase/ssr";

import { cookies } from "next/headers";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  DOCUMENTARY_STORAGE_POLICY,
  validateDocumentaryStorageRecord,
  type DocumentaryStorageRecord,
} from "./documentary-storage";

export const DOCUMENTARY_PLAYBACK_POLICY =
  Object.freeze({
    publishedReaderImplemented: true,
    authenticatedPlaybackImplemented: true,

    commissionerApprovalRequired: true,
    verifiedArchiveRequired: true,
    privateStorageRequired: true,

    productionPlaybackVerified: false,
    playbackEnabled: false,
    downloadEnabled: false,

    maximumSignedUrlLifetimeSeconds: 300,

    publicBucketAllowed: false,
    anonymousPlaybackAllowed: false,

    historicalNewsletterBackfillEnabled: false,

    maximumAutomaticSpendingCents: 0,
  });

type PublishedDocumentary =
  DocumentaryStorageRecord & {
    approvalRevision: string;
    durationSeconds: number;
  };

function reference(
  name: string
): string {
  const value =
    process.env[name]?.trim() ?? "";

  return value.length <= 500
    ? value
    : "";
}

export function getPublishedDocumentaryReadiness() {
  const access =
    getHistoricalAccessPolicy();

  const archiveAuthorizationReference =
    reference(
      "SEASON_ARCHIVE_AUTHORIZATION_REFERENCE"
    );

  const documentaryAuthorizationReference =
    reference(
      "HISTORICAL_FINALE_AUTHORIZATION_REFERENCE"
    );

  const awardAuthorizationReference =
    reference(
      "ANNUAL_AWARD_AUTHORIZATION_REFERENCE"
    );

  const configuredCommissionerId =
    reference("HISTORICAL_COMMISSIONER_ID");

  const archiveReadEnabled =
    access.historicalRecordPublicationAllowed &&
    !!archiveAuthorizationReference &&
    process.env.SEASON_ARCHIVE_READS ===
      "enabled";

  const playbackEnabled =
    archiveReadEnabled &&
    access.documentaryPublicationAllowed &&
    DOCUMENTARY_PLAYBACK_POLICY
      .productionPlaybackVerified &&
    DOCUMENTARY_PLAYBACK_POLICY
      .playbackEnabled &&
    !!documentaryAuthorizationReference &&
    !!awardAuthorizationReference &&
    !!configuredCommissionerId &&
    process.env.DOCUMENTARY_PUBLISHED_PLAYBACK ===
      "enabled";

  return {
    archiveReadEnabled,

    playbackEnabled,

    downloadEnabled:
      playbackEnabled &&
      DOCUMENTARY_PLAYBACK_POLICY.downloadEnabled &&
      process.env.DOCUMENTARY_PUBLISHED_DOWNLOAD ===
        "enabled",

    privateStorageRequired: true,

    anonymousPlaybackAllowed: false,

    historicalNewsletterBackfillEnabled: false,
  };
}

export function isVerifiedLeagueViewerIdentity(
  userId: string,
  email: string | undefined
): boolean {
  const configuredCommissionerId =
    reference("HISTORICAL_COMMISSIONER_ID");

  const configuredCommissionerEmail =
    process.env.COMMISSIONER_EMAIL
      ?.trim()
      .toLowerCase();

  if (!userId.trim()) {
    return false;
  }

  if (
    !!configuredCommissionerId &&
    !!configuredCommissionerEmail &&
    userId === configuredCommissionerId &&
    email?.trim().toLowerCase() ===
      configuredCommissionerEmail
  ) {
    return true;
  }

  // The commissioner controls this separate
  // allowlist of authenticated Supabase user IDs.
  //
  // League membership is not inferred from a
  // display name, team name or submitted email.

  const allowedMemberIds =
    new Set(
      (
        process.env.LEAGUE_MEMBER_USER_IDS ?? ""
      )
        .split(",")
        .map(value => value.trim().toLowerCase())
        .filter(value =>
          /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(
            value
          )
        )
    );

  return allowedMemberIds.has(
    userId.toLowerCase()
  );
}

async function verifiedLeagueViewer() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }

  try {
    const jar = await cookies();

    const client =
      createServerClient(url, key, {
        cookies: {
          getAll() {
            return jar.getAll();
          },

          setAll(
            values: {
              name: string;
              value: string;
              options?: Parameters<
                typeof jar.set
              >[2];
            }[]
          ) {
            for (const value of values) {
              try {
                jar.set(
                  value.name,
                  value.value,
                  value.options
                );
              } catch {
                // Server Components cannot
                // update cookies during rendering.
              }
            }
          },
        },
      });

    const {
      data: { user },
      error,
    } = await client.auth.getUser();

    if (
      error ||
      !user ||
      !isVerifiedLeagueViewerIdentity(
        user.id,
        user.email
      )
    ) {
      return null;
    }

    return user;

  } catch {
    return null;
  }
}

function database() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return null;
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function validSeason(
  season: number
): boolean {
  return (
    Number.isSafeInteger(season) &&
    season >= 2020 &&
    season <= 2100
  );
}

export function validatePublishedDocumentary(
  value: unknown,
  season: number
): PublishedDocumentary | null {
  try {
    if (
      !validSeason(season) ||
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    ) {
      return null;
    }

    const record =
      value as PublishedDocumentary;

    if (
      record.season !== season ||
      record.status !== "published" ||
      record.mediaVerified !== true ||
      record.publicationAuthorized !== true ||
      record.finalApprovalFingerprint !==
        record.videoFingerprint ||
      validateDocumentaryStorageRecord(
        record
      ).length > 0 ||
      !Number.isFinite(record.durationSeconds) ||
      record.durationSeconds < 115 ||
      record.durationSeconds > 125 ||
      !record.publishedAt ||
      Date.parse(record.publishedAt) > Date.now()
    ) {
      return null;
    }

    const expectedRevision =
      createHash("sha256")
        .update(
          JSON.stringify([
            record.season,
            record.revision,
            record.sourceFingerprint,
            record.videoFingerprint,
          ])
        )
        .digest("hex");

    if (
      record.approvalRevision !==
        expectedRevision
    ) {
      return null;
    }

    return record;

  } catch {
    return null;
  }
}

export async function loadPublishedDocumentary(
  season: number
): Promise<PublishedDocumentary | null> {

  if (
    !validSeason(season) ||
    !getPublishedDocumentaryReadiness()
      .playbackEnabled
  ) {
    return null;
  }

  if (!(await verifiedLeagueViewer())) {
    return null;
  }

  try {
    const client = database();

    if (!client) {
      return null;
    }

    const { data, error } =
      await client.rpc(
        "get_published_season_documentary",
        {
          p_season: season,

          p_documentary_authorization_reference:
            reference(
              "HISTORICAL_FINALE_AUTHORIZATION_REFERENCE"
            ),

          p_award_authorization_reference:
            reference(
              "ANNUAL_AWARD_AUTHORIZATION_REFERENCE"
            ),

          p_archive_authorization_reference:
            reference(
              "SEASON_ARCHIVE_AUTHORIZATION_REFERENCE"
            ),

          p_commissioner_id:
            reference(
              "HISTORICAL_COMMISSIONER_ID"
            ),
        }
      );

    if (error) {
      return null;
    }

    return validatePublishedDocumentary(
      data,
      season
    );

  } catch {
    return null;
  }
}

export async function loadAuthorizedSeasonArchive(
  season: number
): Promise<unknown | null> {

  if (
    !validSeason(season) ||
    !getPublishedDocumentaryReadiness()
      .archiveReadEnabled ||
    !(await verifiedLeagueViewer())
  ) {
    return null;
  }

  try {
    const client = database();

    if (!client) {
      return null;
    }

    const { data, error } =
      await client.rpc(
        "read_authorized_season_archive",
        {
          p_season: season,

          p_authorization_reference:
            reference(
              "SEASON_ARCHIVE_AUTHORIZATION_REFERENCE"
            ),
        }
      );

    if (
      error ||
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      data.season !== season ||
      data.status !== "available" ||
      !data.archive ||
      data.archive.season !== season ||
      data.databaseWrites !== 0
    ) {
      return null;
    }

    return data.archive;

  } catch {
    return null;
  }
}

export async function getPublishedDocumentaryLinks(
  season: number
) {
  const record =
    await loadPublishedDocumentary(season);

  if (!record) {
    return {
      videoUrl: null,
      downloadUrl: null,
    };
  }

  const url =
    `/api/documentaries/${season}/playback`;

  return {
    videoUrl: url,

    downloadUrl:
      getPublishedDocumentaryReadiness()
        .downloadEnabled
        ? `${url}?download=1`
        : null,
  };
}

export async function createPublishedDocumentarySignedUrl(
  season: number,
  download = false
): Promise<string | null> {
  const readiness =
    getPublishedDocumentaryReadiness();

  if (
    !readiness.playbackEnabled ||
    (
      download &&
      !readiness.downloadEnabled
    )
  ) {
    return null;
  }

  // Reload and reauthorize every playback request.
  // Do not trust browser-provided storage paths.

  const record =
    await loadPublishedDocumentary(season);

  if (!record) {
    return null;
  }

  try {
    const client = database();

    if (!client) {
      return null;
    }

    const bucketName =
      DOCUMENTARY_STORAGE_POLICY.bucket;

    const initial =
      await client.storage.getBucket(
        bucketName
      );

    if (
      initial.error ||
      initial.data?.public !== false
    ) {
      return null;
    }

    const signed =
      await client.storage
        .from(bucketName)
        .createSignedUrl(
          record.objectPath,

          DOCUMENTARY_PLAYBACK_POLICY
            .maximumSignedUrlLifetimeSeconds,

          download
            ? {
                download:
                  `The-Boys-${season}-Season-Finale.mp4`,
              }
            : undefined
        );

    if (
      signed.error ||
      !signed.data?.signedUrl
    ) {
      return null;
    }

    const final =
      await client.storage.getBucket(
        bucketName
      );

    if (
      final.error ||
      final.data?.public !== false
    ) {
      return null;
    }

    const url =
      new URL(signed.data.signedUrl);

    const configuredUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (
      !configuredUrl ||
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.origin !==
        new URL(configuredUrl).origin ||
      !url.pathname.startsWith(
        `/storage/v1/object/sign/${bucketName}/`
      )
    ) {
      return null;
    }

    const current =
      getPublishedDocumentaryReadiness();

    if (
      !current.playbackEnabled ||
      (
        download &&
        !current.downloadEnabled
      )
    ) {
      return null;
    }

    return url.toString();

  } catch {
    return null;
  }
}