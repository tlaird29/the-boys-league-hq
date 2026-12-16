import "server-only";

import {
  createHash,
} from "node:crypto";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  getHistoricalExecutionAccess,
  claimHistoricalFinaleExecution,
  finishHistoricalFinaleExecution,
} from "./historical-finale-execution-store";

import {
  historicalFinaleRevision,
  type HistoricalFinaleExecutionIdentity,
} from "./historical-finale-execution-identity";

import {
  prepareAnnualAwardReview,
  type AnnualAwardReview,
  type AnnualAwardSelection,
} from "./annual-award-review";

import {
  validateAnnualAwardEvidence,
} from "./annual-award-evidence-validation";

import {
  SEASON_AWARD_DEFINITIONS,
  type SeasonAward,
} from "./season-award-types";

import type {
  SeasonAwardsInput,
} from "./season-awards";

import {
  findManagerById,
} from "./league-managers";

export const ANNUAL_AWARD_APPROVAL_POLICY =
  Object.freeze({
    trustedReviewRegistrationImplemented: true,

    commissionerQueueIntegrationImplemented: true,

    atomicApprovalImplemented: true,

    exactRevisionApprovalRequired: true,

    trustedSourceIntegrationVerified: false,

    factualReviewIntegrationVerified: false,

    productionReviewVerified: false,

    registrationEnabled: false,

    approvalEnabled: false,

    automaticApprovalEnabled: false,

    automaticPublicationEnabled: false,

    historicalNewsletterBackfillEnabled: false,

    maximumAutomaticSpendingCents: 0,
  });

export type RegisteredAnnualAwardReview = {
  season: number;

  revision: number;

  approvalRevision: string;

  sourceFingerprint: string;

  status: "pending" | "approved";

  review: AnnualAwardReview;

  approvedAt: string | null;
};

function authorizationReference() {
  return (
    process.env
      .ANNUAL_AWARD_AUTHORIZATION_REFERENCE
      ?.trim() ?? ""
  );
}

function verifiedCommissionerId(
  commissionerId: string
): boolean {
  const configured =
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim();

  return (
    !!configured &&
    commissionerId === configured &&
    !!process.env.COMMISSIONER_EMAIL
      ?.trim()
  );
}

export function getAnnualAwardApprovalReadiness() {
  const historical =
    getHistoricalAccessPolicy();

  const blockers: string[] = [];

  if (
    !historical.historicalRecordStorageAllowed ||
    !historical.historicalRecordPublicationAllowed
  ) {
    blockers.push(
      "Historical award storage and publication authorization required."
    );
  }

  if (
    !authorizationReference() ||
    authorizationReference().length > 500
  ) {
    blockers.push(
      "Annual award authorization reference required."
    );
  }

  if (
    !process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim() ||
    !process.env.COMMISSIONER_EMAIL
      ?.trim()
  ) {
    blockers.push(
      "Verified commissioner identity required."
    );
  }

  if (
    !ANNUAL_AWARD_APPROVAL_POLICY
      .trustedSourceIntegrationVerified
  ) {
    blockers.push(
      "Trusted completed-season source integration requires verification."
    );
  }

  if (
    !ANNUAL_AWARD_APPROVAL_POLICY
      .factualReviewIntegrationVerified
  ) {
    blockers.push(
      "Proposed award factual review requires verification."
    );
  }

  if (
    !ANNUAL_AWARD_APPROVAL_POLICY
      .productionReviewVerified
  ) {
    blockers.push(
      "End-to-end annual award review requires production verification."
    );
  }

  const ready =
    blockers.length === 0;

  return {
    ready,

    blockers,

    registrationEnabled:
      ready &&
      ANNUAL_AWARD_APPROVAL_POLICY
        .registrationEnabled &&
      getHistoricalExecutionAccess()
        .executionAllowed &&
      process.env.ANNUAL_AWARD_REGISTRATION ===
        "enabled",

    approvalEnabled:
      ready &&
      ANNUAL_AWARD_APPROVAL_POLICY
        .approvalEnabled &&
      process.env.ANNUAL_AWARD_APPROVAL ===
        "enabled",

    commissionerApprovalRequired: true,

    automaticApprovalEnabled: false,

    automaticPublicationEnabled: false,

    historicalNewsletterBackfillEnabled: false,
  };
}

export function validProposedAnnualAwardReview(
  value: unknown
): value is AnnualAwardReview {

  try {

    if (
      !value ||
      typeof value !== "object"
    ) {
      return false;
    }

    const review =
      value as AnnualAwardReview;

    if (
      !Number.isInteger(review.season) ||
      review.season < 2020 ||
      review.season > 2100 ||
      !Number.isSafeInteger(review.revision) ||
      review.revision < 1 ||
      review.status !== "awaiting-review" ||
      review.approvedAt !== null ||
      review.approvedBy !== null ||
      review.publicationEnabled !== false ||
      !Array.isArray(review.issues) ||
      review.issues.length !== 0 ||
      !Array.isArray(review.awards) ||
      review.awards.length !==
        SEASON_AWARD_DEFINITIONS.length ||
      !Array.isArray(review.eligibleManagerIds) ||
      review.eligibleManagerIds.length < 2 ||
      review.eligibleManagerIds.some(
        id =>
          typeof id !== "string" ||
          !id.trim()
      ) ||
      new Set(review.eligibleManagerIds).size !==
        review.eligibleManagerIds.length
    ) {
      return false;
    }

    const eligible =
      new Set(
        review.eligibleManagerIds
      );

    const projectedAwards:
      SeasonAward[] = [];

    for (const award of review.awards) {

      const definition =
        SEASON_AWARD_DEFINITIONS.find(
          item => item.id === award.id
        );

      if (
        !definition ||
        award.season !== review.season ||
        award.name !== definition.name ||
        award.method !== definition.method ||
        award.group !== definition.group ||
        award.icon !== definition.icon ||
        award.description !== definition.description ||
        typeof award.explanation !== "string" ||
        !award.explanation.trim() ||
        award.explanation.length > 4000 ||
        !Array.isArray(award.recipients) ||
        award.recipients.length === 0 ||
        award.recipients.length > 20 ||
        award.recipients.some(
          recipient =>
            !eligible.has(recipient.managerId) ||
            typeof recipient.evidence !==
              "string" ||
            recipient.evidence.length > 4000
        )
      ) {
        return false;
      }

      if (
        definition.method === "automatic" &&
        award.status !== "calculated"
      ) {
        return false;
      }

      if (
        definition.method === "review" &&
        award.status !== "awaiting-review"
      ) {
        return false;
      }

      // Validate the proposed award contents only.
      // This temporary projection does not create
      // commissioner approval or alter the stored draft.

      projectedAwards.push({
        ...award,

        status:
          award.method === "review"
            ? "approved"
            : "calculated",
      });
    }

    const validation =
      validateAnnualAwardEvidence({
        season: review.season,
        seasonComplete: true,
        historicalCoverageVerified: true,
        publicationAuthorized: true,
        awards: projectedAwards,
      });

    return validation.complete;

  } catch {
    return false;
  }
}

export function buildProposedAnnualAwardReview(
  input: SeasonAwardsInput,

  selections:
    readonly AnnualAwardSelection[]
): AnnualAwardReview | null {

  try {

    if (
      input.finalSeason?.finished !== true ||
      input.finalSeason.standingsVerified !== true ||
      input.historicalCoverageVerified !== true
    ) {
      return null;
    }

    const base =
      prepareAnnualAwardReview(input);

    if (base.status !== "awaiting-review") {
      return null;
    }

    const expected =
      SEASON_AWARD_DEFINITIONS.filter(
        definition =>
          definition.method === "review"
      );

    if (
      selections.length !== expected.length ||
      new Set(
        selections.map(
          selection => selection.awardId
        )
      ).size !== expected.length
    ) {
      return null;
    }

    const standings =
      new Map(
        input.finalSeason.standings.map(
          team => [
            team.managerId,
            team,
          ] as const
        )
      );

    const proposedAwards =
      base.awards.map(
        (award): SeasonAward => {

          // Automatic awards remain unchanged.

          if (
            award.method === "automatic"
          ) {
            return award;
          }

          const selection =
            selections.find(
              item =>
                item.awardId === award.id
            );

          if (
            !selection ||
            !selection.explanation.trim() ||
            !selection.recipients.length
          ) {
            throw new Error(
              "Missing proposed award selection."
            );
          }

          const recipients =
            selection.recipients.map(
              recipient => {

                const team =
                  standings.get(
                    recipient.managerId
                  );

                const knownName =
                  findManagerById(
                    recipient.managerId
                  )?.name ??
                  input.managerNames?.[
                    recipient.managerId
                  ];

                if (
                  !team ||
                  recipient.teamName.trim() !==
                    team.teamName.trim() ||
                  !knownName ||
                  recipient.managerName.trim() !==
                    knownName.trim()
                ) {
                  throw new Error(
                    "Proposed recipient does not match verified season identity."
                  );
                }

                return {
                  ...recipient,
                };
              }
            );

          return {
            ...award,

            status: "awaiting-review",

            explanation:
              selection.explanation.trim(),

            recipients,
          };
        }
      );

    const proposed: AnnualAwardReview = {
      ...base,

      awards: proposedAwards,

      status: "awaiting-review",

      approvedBy: null,

      approvedAt: null,

      publicationEnabled: false,
    };

    return validProposedAnnualAwardReview(
      proposed
    )
      ? proposed
      : null;

  } catch {
    return null;
  }
}

export async function registerAnnualAwardReview(
  client: SupabaseClient,
  request: {
    input: SeasonAwardsInput;

    selections:
      readonly AnnualAwardSelection[];

    verifiedSourceFingerprint: string;

    independentFactualReviewPassed: boolean;
  }
) {
  const readiness =
    getAnnualAwardApprovalReadiness();

  const result = (
    status: string,

    approvalRevision: string | null = null
  ) => ({
    status,

    approvalRevision,

    commissionerApprovalRequired: true,

    automaticApprovalPerformed: false,

    published: false,

    emailsSent: 0,

    historicalNewsletterJobs: 0,

    amountSpentCents: 0,
  });

  if (!readiness.registrationEnabled) {
    return result("blocked");
  }

  if (
    request.independentFactualReviewPassed !== true ||
    !/^[a-f0-9]{64}$/.test(
      request.verifiedSourceFingerprint
    )
  ) {
    return result("unverified");
  }

  const review =
    buildProposedAnnualAwardReview(
      request.input,
      request.selections
    );

  if (!review) {
    return result("invalid");
  }

  const proposalFingerprint =
    createHash("sha256")
      .update(
        JSON.stringify(review)
      )
      .digest("hex");

  const identity:
    HistoricalFinaleExecutionIdentity = {
      season: review.season,

      action: "generate-awards",

      inputRevision:
        historicalFinaleRevision([
          request.verifiedSourceFingerprint,
          proposalFingerprint,

          createHash("sha256")
            .update(
              authorizationReference()
            )
            .digest("hex"),
        ]),
    };

  const execution =
    await claimHistoricalFinaleExecution(
      client,
      identity
    );

  if (!execution.claim) {
    return result(execution.status);
  }

  const claim =
    execution.claim;

  try {

    const { data, error } =
      await client.rpc(
        "register_annual_award_review",
        {
          p_execution_key:
            claim.executionKey,

          p_owner_token:
            claim.ownerToken,

          p_input_revision:
            claim.identity.inputRevision,

          p_season:
            review.season,

          p_source_fingerprint:
            request.verifiedSourceFingerprint,

          p_authorization_reference:
            authorizationReference(),

          p_review:
            review,
        }
      );

    if (
      error ||
      !data ||
      typeof data !== "object"
    ) {
      return result(
        "reconciliation-required"
      );
    }

    const response =
      data as {
        status?: string;
        season?: number;
        revision?: number;
        approvalRevision?: string;
      };

    if (
      response.status === "registered" ||
      response.status === "already-completed"
    ) {
      if (
        response.season !== review.season ||
        !Number.isSafeInteger(response.revision) ||
        typeof response.approvalRevision !==
          "string" ||
        !/^[a-f0-9]{64}$/.test(
          response.approvalRevision
        )
      ) {
        return result(
          "reconciliation-required"
        );
      }

      return result(
        response.status,
        response.approvalRevision
      );
    }

    if (
      response.status === "invalid" ||
      response.status === "conflict" ||
      response.status === "already-approved"
    ) {

      const completed =
        await finishHistoricalFinaleExecution(
          client,
          {
            claim,
            status: "failed",
            failureReason:
              "Annual award registration requires review.",
          }
        );

      return result(
        completed.recorded
          ? response.status
          : "reconciliation-required"
      );
    }

    return result(
      "reconciliation-required"
    );

  } catch {
    return result(
      "reconciliation-required"
    );
  }
}

export async function loadRegisteredAnnualAwardReview(
  client: SupabaseClient,

  request: {
    season: number;

    approvalRevision: string;

    commissionerId: string;
  }
): Promise<RegisteredAnnualAwardReview | null> {

  if (
    !getAnnualAwardApprovalReadiness()
      .approvalEnabled ||
    !verifiedCommissionerId(
      request.commissionerId
    ) ||
    !Number.isInteger(request.season) ||
    request.season < 2020 ||
    request.season > 2100 ||
    !/^[a-f0-9]{64}$/.test(
      request.approvalRevision
    )
  ) {
    return null;
  }

  try {

    const { data, error } =
      await client.rpc(
        "get_registered_annual_award_review",
        {
          p_season:
            request.season,

          p_approval_revision:
            request.approvalRevision,

          p_authorization_reference:
            authorizationReference(),
        }
      );

    if (
      error ||
      !data ||
      typeof data !== "object"
    ) {
      return null;
    }

    const review =
      data as RegisteredAnnualAwardReview;

    if (
      review.season !== request.season ||
      review.approvalRevision !==
        request.approvalRevision ||
      !/^[a-f0-9]{64}$/.test(
        review.sourceFingerprint
      ) ||
      !Number.isSafeInteger(review.revision) ||
      review.revision < 1 ||
      !validProposedAnnualAwardReview(
        review.review
      ) ||
      review.review.season !== review.season ||
      review.review.revision !== review.revision ||
      (
        review.status !== "pending" &&
        review.status !== "approved"
      )
    ) {
      return null;
    }

    if (
      review.status === "pending" &&
      review.approvedAt !== null
    ) {
      return null;
    }

    if (
      review.status === "approved" &&
      (
        typeof review.approvedAt !== "string" ||
        !Number.isFinite(
          Date.parse(review.approvedAt)
        ) ||
        Date.parse(review.approvedAt) > Date.now()
      )
    ) {
      return null;
    }

    return review;

  } catch {
    return null;
  }
}

export async function approveRegisteredAnnualAwards(
  client: SupabaseClient,

  request: {
    season: number;

    approvalRevision: string;

    commissionerId: string;

    commissionerAuthenticated: boolean;

    confirmedExactReview: boolean;
  }
) {
  const result = (status: string) => ({
    status,

    published: false,

    automaticApprovalPerformed: false,

    commissionerApprovalRequired: true,

    historicalNewsletterJobs: 0,

    emailsSent: 0,
  });

  if (
    !request.commissionerAuthenticated ||
    !request.confirmedExactReview ||
    !verifiedCommissionerId(
      request.commissionerId
    )
  ) {
    return result("unauthorized");
  }

  const review =
    await loadRegisteredAnnualAwardReview(
      client,
      request
    );

  if (!review) {
    return result("unavailable");
  }

  try {

    const { data, error } =
      await client.rpc(
        "approve_registered_annual_awards",
        {
          p_season:
            request.season,

          p_approval_revision:
            request.approvalRevision,

          p_commissioner_id:
            request.commissionerId,

          p_authorization_reference:
            authorizationReference(),
        }
      );

    if (error) {
      return result(
        "reconciliation-required"
      );
    }

    if (
      data === "approved" ||
      data === "already-approved" ||
      data === "stale-or-unavailable" ||
      data === "conflict" ||
      data === "invalid"
    ) {
      return result(data);
    }

    return result(
      "reconciliation-required"
    );

  } catch {
    return result(
      "reconciliation-required"
    );
  }
}