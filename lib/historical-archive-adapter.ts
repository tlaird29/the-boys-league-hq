
import {
  prepareSeasonArchive,
} from "./season-archive-preparation";

import {
  evaluateHistoricalStorage,
  type HistoricalStorageReviewInput,
} from "./historical-storage-eligibility";

type SeasonArchiveInput =
  Parameters<
    typeof prepareSeasonArchive
  >[0];

type PreparedSeasonArchive =
  ReturnType<
    typeof prepareSeasonArchive
  >;

export type HistoricalArchiveAdapterInput = {
  storageReview:
    HistoricalStorageReviewInput;

  archiveInput:
    SeasonArchiveInput | null;
};

export type HistoricalArchiveAdapterResult = {
  status:
    | "authorization-required"
    | "source-unverified"
    | "needs-review"
    | "prepared";

  prepared: boolean;

  issues: string[];

  archive:
    PreparedSeasonArchive | null;

  databaseWrites: 0;

  publicationAuthorized: false;
};

export function prepareHistoricalArchive(
  input: HistoricalArchiveAdapterInput
): HistoricalArchiveAdapterResult {

  function blocked(
    status:
      | "authorization-required"
      | "source-unverified"
      | "needs-review",

    issues: string[]

  ): HistoricalArchiveAdapterResult {

    return {
      status,
      prepared: false,
      issues,
      archive: null,
      databaseWrites: 0,
      publicationAuthorized: false,
    };
  }

  const storage =
    evaluateHistoricalStorage(
      input.storageReview
    );

  if (!storage.eligible) {

    const status =
      storage.status === "eligible"
        ? "needs-review"
        : storage.status;

    return blocked(
      status,
      storage.issues
    );
  }

  const archiveInput =
    input.archiveInput;

  if (!archiveInput) {
    return blocked(
      "needs-review",
      [
        "Completed season archive evidence is required.",
      ]
    );
  }

  const seasonInput =
    archiveInput.seasonInput;

  if (
    !Number.isInteger(
      seasonInput.season
    ) ||
    seasonInput.season < 2020 ||
    seasonInput.season >
      input.storageReview.throughSeason
  ) {
    return blocked(
      "needs-review",
      [
        "Archive season is outside verified historical coverage.",
      ]
    );
  }

  const finalSeason =
    seasonInput.finalSeason;

  if (!finalSeason) {
    return blocked(
      "needs-review",
      [
        "Final season evidence is required.",
      ]
    );
  }

  if (
    finalSeason.season !==
    seasonInput.season
  ) {
    return blocked(
      "needs-review",
      [
        "Final season evidence does not match the archive season.",
      ]
    );
  }

  if (
    finalSeason.finished !== true
  ) {
    return blocked(
      "needs-review",
      [
        "An unfinished season cannot be archived as complete.",
      ]
    );
  }

  if (
    seasonInput.historicalCoverageVerified !== true ||
    finalSeason.standingsVerified !== true
  ) {
    return blocked(
      "needs-review",
      [
        "Complete historical standings and matchup evidence are required.",
      ]
    );
  }

  if (
    archiveInput.playerCoverageVerified !== true
  ) {
    return blocked(
      "needs-review",
      [
        "Verified player performance coverage is required.",
      ]
    );
  }

  if (
    archiveInput.sourceAccessAuthorized !== true ||
    archiveInput.retentionAuthorized !== true
  ) {
    return blocked(
      "authorization-required",
      [
        "Season archive authorization is incomplete.",
      ]
    );
  }

  try {

    const archive =
      prepareSeasonArchive(
        archiveInput
      );

    if (
      !archive.verified ||
      !archive.payload ||
      !archive.fingerprint
    ) {
      return blocked(
        "needs-review",

        archive.issues.length > 0
          ? archive.issues
          : [
              "Season archive preparation failed.",
            ]
      );
    }

    return {
      status: "prepared",

      prepared: true,

      issues: [],

      archive,

      databaseWrites: 0,

      publicationAuthorized: false,
    };

  } catch {

    return blocked(
      "needs-review",
      [
        "Season archive preparation could not be completed.",
      ]
    );
  }
}
