import {
  SEASON_AWARD_DEFINITIONS,
  type AwardRecipient,
  type SeasonAward,
  type SeasonAwardId,
} from "./season-award-types";

import {
  calculateSeasonAwards,
  type SeasonAwardsInput,
} from "./season-awards";

export type AnnualAwardSelection = {
  awardId: SeasonAwardId;
  recipients: AwardRecipient[];
  explanation: string;
};

export type AnnualAwardReview = {
  season: number;
  revision: number;
  status: "blocked" | "awaiting-review" | "approved";
  awards: SeasonAward[];
  eligibleManagerIds: string[];
  issues: string[];
  approvedAt: string | null;
  approvedBy: string | null;
  publicationEnabled: false;
};

export function prepareAnnualAwardReview(
  input: SeasonAwardsInput
): AnnualAwardReview {
  const calculated =
    calculateSeasonAwards(input);

  const eligibleManagerIds = [
    ...new Set(
      input.finalSeason?.standings.map(
        team => team.managerId
      ) ?? []
    ),
  ].sort();

  const ready =
    calculated.verified &&
    calculated.automaticAwardsCalculated === 7 &&
    calculated.awardsAwaitingReview === 7;

  return {
    season: input.season,
    revision: 1,

    status: ready
      ? "awaiting-review"
      : "blocked",

    awards: calculated.awards,
    eligibleManagerIds,

    issues: ready
      ? []
      : calculated.issues.length > 0
        ? calculated.issues
        : ["Annual award calculations are incomplete."],

    approvedAt: null,
    approvedBy: null,
    publicationEnabled: false,
  };
}

export function approveAnnualAwardReview(
  review: AnnualAwardReview,
  request: {
    season: number;
    revision: number;
    commissionerId: string;
    commissionerAuthorized: boolean;
    selections: readonly AnnualAwardSelection[];
  },
  now = new Date()
): AnnualAwardReview {
  function reject(
    issue: string
  ): AnnualAwardReview {
    return {
      ...review,
      issues: [issue],
      publicationEnabled: false,
    };
  }

  if (
    !request.commissionerAuthorized ||
    !request.commissionerId.trim()
  ) {
    return reject(
      "Commissioner authorization required."
    );
  }

  if (
    review.status !== "awaiting-review"
  ) {
    return reject(
      "Award edition is not awaiting review."
    );
  }

  if (
    request.season !== review.season ||
    request.revision !== review.revision
  ) {
    return reject(
      "Season or review revision mismatch."
    );
  }

  if (!Number.isFinite(now.getTime())) {
    return reject(
      "Invalid approval timestamp."
    );
  }

  const expected =
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "review"
    );

  if (
    request.selections.length !== expected.length
  ) {
    return reject(
      "All reviewed awards require a selection."
    );
  }

  const selections = new Map<
    SeasonAwardId,
    AnnualAwardSelection
  >();

  const eligibleManagers =
    new Set(review.eligibleManagerIds);

  for (const selection of request.selections) {
    if (
      !expected.some(
        award => award.id === selection.awardId
      ) ||
      selections.has(selection.awardId) ||
      !selection.explanation.trim() ||
      selection.recipients.length === 0
    ) {
      return reject(
        "Invalid or duplicate reviewed award."
      );
    }

    const recipientIds = new Set<string>();

    for (const recipient of selection.recipients) {
      const identity = [
        recipient.managerId,
        recipient.playerName ?? "",
      ].join(":");

      if (
        !eligibleManagers.has(
          recipient.managerId
        ) ||
        !recipient.managerName.trim() ||
        !recipient.teamName.trim() ||
        !recipient.evidence.trim() ||
        recipientIds.has(identity) ||
        (
          recipient.value !== undefined &&
          !Number.isFinite(recipient.value)
        )
      ) {
        return reject(
          "Invalid award recipient or evidence."
        );
      }

      recipientIds.add(identity);
    }

    selections.set(
      selection.awardId,
      selection
    );
  }

  const awards = review.awards.map(
    (award): SeasonAward => {
      if (award.method === "automatic") {
        return award;
      }

      const selection =
        selections.get(award.id);

      if (!selection) {
        return award;
      }

      return {
        ...award,
        status: "approved",
        recipients: selection.recipients.map(
          recipient => ({ ...recipient })
        ),
        explanation: selection.explanation,
      };
    }
  );

  if (
    awards.length !==
      SEASON_AWARD_DEFINITIONS.length ||
    awards.some(
      award =>
        award.recipients.length === 0 ||
        (
          award.method === "automatic"
            ? award.status !== "calculated"
            : award.status !== "approved"
        )
    )
  ) {
    return reject(
      "Annual award edition is incomplete."
    );
  }

  return {
    ...review,
    revision: review.revision + 1,
    status: "approved",
    awards,
    issues: [],
    approvedAt: now.toISOString(),
    approvedBy: request.commissionerId,
    publicationEnabled: false,
  };
}
