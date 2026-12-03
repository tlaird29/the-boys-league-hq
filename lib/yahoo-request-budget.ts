import {
  YAHOO_PRIVATE_ACCESS_POLICY,
} from "./yahoo-authorized-leagues";

import {
  YAHOO_REQUEST_POLICY,
} from "./yahoo-request-coordinator";

import {
  YAHOO_SETTINGS_POLICY,
} from "./yahoo-league-settings";

export const YAHOO_BUDGET_REVIEW_POLICY =
  Object.freeze({
    version: "1.0.0",
    maximumFullSeasonRequestsAuthorized: 0,
    fullSeasonRetrievalEnabled: false,
    automaticRetrievalEnabled: false,
    historicalRetentionEnabled: false,
    publicationEnabled: false,
  });

export function assessYahooRequestBudget() {
  const privatePreviewLimit =
    YAHOO_PRIVATE_ACCESS_POLICY
      .maximumRequestsPerPreview;

  const existingSessionLimit =
    YAHOO_REQUEST_POLICY
      .maximumRequestsPerSession;

  const settingsRequestLimit =
    YAHOO_SETTINGS_POLICY
      .maximumFantasyApiRequests;

  const settingsWithinPreviewBudget =
    settingsRequestLimit <=
    privatePreviewLimit;

  const coordinatorWithinPreviewBudget =
    existingSessionLimit <=
    privatePreviewLimit;

  const maximumScoreboardWeeksWithinPreview =
    Math.max(
      0,
      privatePreviewLimit - 1
    );

  const issues: string[] = [];

  if (!settingsWithinPreviewBudget) {
    issues.push(
      "Settings requests exceed the private preview budget."
    );
  }

  if (!coordinatorWithinPreviewBudget) {
    issues.push(
      "The existing retrieval coordinator exceeds " +
      "the original private preview request budget."
    );
  }

  return {
    status:
      issues.length === 0
        ? "consistent"
        : "policy-review-required",

    privatePreviewLimit,
    existingSessionLimit,
    settingsRequestLimit,

    settingsWithinPreviewBudget,
    coordinatorWithinPreviewBudget,

    maximumScoreboardWeeksWithinPreview,

    issues,

    budgetExpansionAuthorized: false,
    fullSeasonRetrievalEnabled: false,
    automaticRetrievalEnabled: false,

    yahooRequests: 0,
    databaseWrites: 0,
  };
}

export function assertYahooFullSeasonBudget(
  requestedWeeks: number
): never {
  if (
    !Number.isInteger(requestedWeeks) ||
    requestedWeeks < 1 ||
    requestedWeeks > 18
  ) {
    throw new Error(
      "Invalid full-season retrieval request."
    );
  }

  throw new Error(
    "Full-season Yahoo retrieval is disabled " +
    "pending request budget reconciliation " +
    "and permitted-use verification."
  );
}