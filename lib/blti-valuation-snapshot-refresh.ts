import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadExperimentalBltiCatalog,
} from "./blti-experimental-valuation-service";

import {
  validateBltiValuationSnapshot,
} from "./blti-valuation-snapshot-validation";

import {
  verifyBltiSeasonSnapshot,
} from "./blti-annual-season-policy";

export async function refreshBltiValuationSnapshot() {
  const failure = (
    status: string,
    reason: string
  ) => ({
    status,
    reason,
    previousSnapshotPreserved: true,
    officialRulingsEnabled: false,
  });

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return failure(
      "blocked",
      "Database configuration unavailable."
    );
  }

  const client = createClient(
    url,
    key,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

  try {
    const catalog =
      await loadExperimentalBltiCatalog();

    if (
      catalog.status !== "experimental"
    ) {
      return failure(
        catalog.reason === "Provisional fantasy season completed."
          ? "not-due" : "unavailable",
        catalog.reason
      );
    }

    if (!catalog.finalReadiness.snapshotValid) {
      return failure("rejected", "Final valuation integrity audit failed.");
    }

    const validation =
      validateBltiValuationSnapshot(
        catalog
      );

    if (!validation.valid) {
      return failure(
        "rejected",
        validation.reason
      );
    }

    const seasonValidation =
      verifyBltiSeasonSnapshot({
        season: catalog.season,
        throughWeek: catalog.throughWeek,
        calculatedAt: catalog.calculatedAt,
      });

    if (!seasonValidation.seasonMatches) {
      return failure(
        "rejected",
        "Previous-season valuations cannot be published for the new season."
      );
    }

    if (
      validation.stale ||
      !seasonValidation.fresh
    ) {
      return failure(
        "rejected",
        "Calculated snapshot is stale."
      );
    }

    if (!seasonValidation.valid) {
      return failure(
        "rejected",
        "Current-season snapshot verification failed."
      );
    }

    const {
      data,
      error,
    } = await client.rpc(
      "blti_save_experimental_valuations",
      {
        p_season: catalog.season,

        p_through_week:
          catalog.throughWeek,

        p_calculated_at:
          catalog.calculatedAt,

        p_payload: catalog,
      }
    );

    if (error) {
      console.error(
        "[BLTI Snapshot Save]",
        error.message
      );

      return failure(
        "failed",
        "Database snapshot save failed."
      );
    }

    if (data !== true) {
      return failure(
        "not-replaced",
        "Existing snapshot retained by storage safeguards."
      );
    }

    return {
      status: "completed",

      season: catalog.season,

      throughWeek:
        catalog.throughWeek,

      calculatedAt:
        catalog.calculatedAt,

      playerCount:
        catalog.playerCount,

      valuedPlayerCount:
        catalog.valuedPlayerCount,

      forecastCount:
        catalog.forecastCount,

      threeSourceMatches:
        catalog.threeSourceMatches,

      databaseWrites: 1,

      finalReadiness: catalog.finalReadiness,

      previousSeasonGradeCarryover: false,

      yahooConnectionRequired: false,

      officialRulingsEnabled: false,
    };
  } catch (error) {
    console.error(
      "[BLTI Snapshot Refresh]",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return failure(
      "failed",
      "Valuation refresh failed."
    );
  }
}
