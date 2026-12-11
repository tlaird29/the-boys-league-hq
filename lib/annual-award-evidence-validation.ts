import {
  SEASON_AWARD_DEFINITIONS,
  type SeasonAward,
} from "./season-award-types";

export type AnnualAwardEvidence = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
  awards: readonly SeasonAward[];
};

export function validateAnnualAwardEvidence(
  edition: AnnualAwardEvidence
) {
  const issues: string[] = [];

  if (
    !Number.isInteger(edition.season) ||
    edition.season < 2020 ||
    edition.season > 2100
  ) {
    issues.push("Invalid award season.");
  }

  if (!edition.seasonComplete) {
    issues.push("Season is incomplete.");
  }

  if (!edition.historicalCoverageVerified) {
    issues.push("Historical coverage is unverified.");
  }

  if (!edition.publicationAuthorized) {
    issues.push("Publication is unauthorized.");
  }

  const seen = new Set<string>();

  let automaticCompleted = 0;
  let reviewedCompleted = 0;

  for (const award of edition.awards) {
    const definition =
      SEASON_AWARD_DEFINITIONS.find(
        item => item.id === award.id
      );

    if (
      !definition ||
      award.season !== edition.season ||
      seen.has(award.id)
    ) {
      issues.push(
        `Invalid or duplicate award: ${award.id}`
      );

      continue;
    }

    seen.add(award.id);

    if (
      award.method !== definition.method ||
      award.group !== definition.group ||
      award.name !== definition.name
    ) {
      issues.push(
        `Award definition mismatch: ${award.id}`
      );

      continue;
    }

    const completed =
      award.status === "calculated" ||
      award.status === "approved";

    if (!completed) {
      if (award.recipients.length > 0) {
        issues.push(
          `Unfinished award contains recipients: ${award.id}`
        );
      }

      continue;
    }

    if (
      definition.method === "automatic" &&
      award.status !== "calculated"
    ) {
      issues.push(
        `Invalid automatic award status: ${award.id}`
      );

      continue;
    }

    if (
      definition.method === "review" &&
      award.status !== "approved"
    ) {
      issues.push(
        `Commissioner approval missing: ${award.id}`
      );

      continue;
    }

    if (award.recipients.length === 0) {
      issues.push(
        `Missing recipients: ${award.id}`
      );

      continue;
    }

    const recipientIds = new Set<string>();

    let validRecipients = true;

    for (const recipient of award.recipients) {
      const identity = [
        recipient.managerId,
        recipient.playerName ?? "",
      ].join(":");

      if (
        !recipient.managerId.trim() ||
        !recipient.managerName.trim() ||
        !recipient.teamName.trim() ||
        !recipient.evidence.trim() ||
        recipientIds.has(identity)
      ) {
        issues.push(
          `Invalid recipient evidence: ${award.id}`
        );

        validRecipients = false;
      }

      recipientIds.add(identity);

      if (
        recipient.value !== undefined &&
        !Number.isFinite(recipient.value)
      ) {
        issues.push(
          `Invalid award value: ${award.id}`
        );

        validRecipients = false;
      }

      if (
        recipient.week !== undefined &&
        (
          !Number.isInteger(recipient.week) ||
          recipient.week < 1 ||
          recipient.week > 18
        )
      ) {
        issues.push(
          `Invalid award week: ${award.id}`
        );

        validRecipients = false;
      }

      if (
        award.id === "goat-of-year" ||
        award.id === "bum-of-year"
      ) {
        if (
          recipient.playerName ||
          recipient.unit !== "trophies" ||
          typeof recipient.value !== "number" ||
          !Number.isInteger(recipient.value) ||
          recipient.value <= 0
        ) {
          issues.push(
            `Invalid annual trophy total: ${award.id}`
          );

          validRecipients = false;
        }
      }
    }

    if (
      award.id === "champion" &&
      award.recipients.length !== 1
    ) {
      issues.push(
        "Expected one official league champion."
      );

      validRecipients = false;
    }

    if (!validRecipients) {
      continue;
    }

    if (definition.method === "automatic") {
      automaticCompleted++;
    } else {
      reviewedCompleted++;
    }
  }

  const expectedAutomatic =
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "automatic"
    ).length;

  const expectedReviewed =
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "review"
    ).length;

  const automaticReady =
    automaticCompleted === expectedAutomatic;

  const reviewedReady =
    reviewedCompleted === expectedReviewed;

  return {
    season: edition.season,
    valid: issues.length === 0,
    issues: [...new Set(issues)],
    automaticCompleted,
    reviewedCompleted,
    expectedAutomatic,
    expectedReviewed,
    automaticReady,
    reviewedReady,
    complete:
      issues.length === 0 &&
      automaticReady &&
      reviewedReady,
    publicationReady:
      issues.length === 0 &&
      automaticReady &&
      reviewedReady,
    automaticPublicationEnabled: false,
  };
}
