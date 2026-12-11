import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  prepareAuthorizedAnnualPublication,
} from "./annual-season-publication-service";

import {
  verifyAnnualAwardDatabaseRecord,
} from "./annual-award-database-record";

import type {
  AnnualAwardReview,
} from "./annual-award-review";

import type {
  AnnualAwardsEdition,
} from "../app/components/annual-awards-collection";

export const ANNUAL_AWARD_STORAGE_POLICY =
  Object.freeze({
    table: "annual_award_editions",
    automaticWritesEnabled: false,
    automaticPublicationEnabled: false,
  });

export function getAnnualAwardDatabaseAccess() {
  const historical =
    getHistoricalAccessPolicy();

  const authorizationReference =
    process.env
      .ANNUAL_AWARD_AUTHORIZATION_REFERENCE
      ?.trim() ?? "";

  return {
    authorizationReference,

    readAllowed:
      authorizationReference.length > 0 &&
      historical.historicalRecordPublicationAllowed &&
      process.env.ANNUAL_AWARD_READS ===
        "enabled",

    writeAllowed:
      authorizationReference.length > 0 &&
      historical.historicalRecordStorageAllowed &&
      ANNUAL_AWARD_STORAGE_POLICY
        .automaticWritesEnabled &&
      process.env.ANNUAL_AWARD_WRITES ===
        "enabled",

    automaticPublicationEnabled: false,
  };
}

function getDatabaseClient() {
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

export async function readPublishedAnnualAwards():
  Promise<AnnualAwardsEdition[]> {
  const access =
    getAnnualAwardDatabaseAccess();

  if (!access.readAllowed) {
    return [];
  }

  try {
    const client =
      getDatabaseClient();

    if (!client) {
      return [];
    }

    const { data, error } =
      await client
        .from(
          ANNUAL_AWARD_STORAGE_POLICY.table
        )
        .select("*")
        .eq("status", "published")
        .eq("source", "yahoo")
        .eq(
          "authorization_reference",
          access.authorizationReference
        )
        .order("season", {
          ascending: false,
        })
        .limit(100);

    if (error || !Array.isArray(data)) {
      return [];
    }

    const editions: AnnualAwardsEdition[] = [];

    const seenSeasons =
      new Set<number>();

    for (const row of data) {
      const record =
        verifyAnnualAwardDatabaseRecord(
          row,
          access.authorizationReference
        );

      if (!record) {
        continue;
      }

      if (
        seenSeasons.has(record.season)
      ) {
        return [];
      }

      seenSeasons.add(record.season);

      const publication =
        prepareAuthorizedAnnualPublication({
          season: record.season,
          seasonComplete: true,
          historicalCoverageVerified: true,
          review: record.review_payload,
          documentary: null,
          asset: null,
        });

      if (
        publication.awardsReady &&
        publication.awardEdition
      ) {
        editions.push(
          publication.awardEdition
        );
      }
    }

    return editions;
  } catch {
    console.error(
      "Annual award database read failed."
    );

    return [];
  }
}

export async function storeApprovedAnnualAwards(
  input: {
    review: AnnualAwardReview;
    seasonComplete: boolean;
    historicalCoverageVerified: boolean;
  }
) {
  const access =
    getAnnualAwardDatabaseAccess();

  if (!access.writeAllowed) {
    return {
      status: "blocked" as const,
      databaseWrites: 0,
    };
  }

  const review = input.review;

  const publication =
    prepareAuthorizedAnnualPublication({
      season: review.season,
      seasonComplete: input.seasonComplete,
      historicalCoverageVerified:
        input.historicalCoverageVerified,
      review,
      documentary: null,
      asset: null,
    });

  if (!publication.awardsReady) {
    return {
      status: "blocked" as const,
      databaseWrites: 0,
    };
  }

  try {
    const client =
      getDatabaseClient();

    if (!client) {
      return {
        status: "unavailable" as const,
        databaseWrites: 0,
      };
    }

    const { error } =
      await client
        .from(
          ANNUAL_AWARD_STORAGE_POLICY.table
        )
        .insert({
          season: review.season,
          revision: review.revision,
          status: "approved",
          source: "yahoo",

          authorization_reference:
            access.authorizationReference,

          historical_coverage_verified:
            input.historicalCoverageVerified,

          season_complete:
            input.seasonComplete,

          review_payload: review,
          approved_by: review.approvedBy,
          approved_at: review.approvedAt,
          published_at: null,
        });

    return {
      status: error
        ? "failed" as const
        : "stored" as const,

      databaseWrites: error ? 0 : 1,
    };
  } catch {
    return {
      status: "failed" as const,
      databaseWrites: 0,
    };
  }
}
