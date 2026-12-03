import {
  assertPrivateYahooRetrieval,
  YAHOO_PRIVATE_ACCESS_POLICY,
} from "./yahoo-authorized-leagues";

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

export const YAHOO_CENTRAL_BUDGET_POLICY =
  Object.freeze({
    version: "1.1.0",

    singleWeekMaximum:
      YAHOO_PRIVATE_ACCESS_POLICY
        .maximumRequestsPerPreview,

    settingsMaximum: Math.min(
      YAHOO_SETTINGS_POLICY
        .maximumFantasyApiRequests,

      YAHOO_PRIVATE_ACCESS_POLICY
        .maximumRequestsPerPreview
    ),

    multiweekMaximum: 4,
    maximumPreviewWeeks: 3,

    maximumConcurrentRequests: 1,
    minimumRequestIntervalMs: 500,
    requestTimeoutMs: 10000,

    automaticRetries: false,
    fullSeasonEnabled: false,
    automaticRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,

    policySource:
      "application-imposed-safeguards",
  });

export function assessYahooRequestBudget() {
  const privatePreviewLimit =
    YAHOO_PRIVATE_ACCESS_POLICY
      .maximumRequestsPerPreview;

  const existingSessionLimit =
    YAHOO_CENTRAL_BUDGET_POLICY
      .multiweekMaximum;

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

export type YahooBudgetMode =
  | "single-week"
  | "league-settings"
  | "multiweek"
  | "full-season"
  | "automatic-import";

export type YahooBudgetInput = {
  mode: YahooBudgetMode;
  leagueKey: string;
  weeks?: readonly number[];
  now?: Date;
};

export function createYahooRequestBudget(
  input: YahooBudgetInput
) {
  const {
    mode,
    leagueKey,
    now = new Date(),
  } = input;

  const weeks = [...(input.weeks ?? [])];

  if (
    mode === "full-season" ||
    mode === "automatic-import"
  ) {
    throw new Error(
      "Requested retrieval mode is disabled."
    );
  }

  if (
    mode !== "single-week" &&
    mode !== "league-settings" &&
    mode !== "multiweek"
  ) {
    throw new Error(
      "Unsupported retrieval mode."
    );
  }

  assertPrivateYahooRetrieval(
    leagueKey,
    1,
    now
  );

  if (
    new Set(weeks).size !== weeks.length
  ) {
    throw new Error(
      "Duplicate requested weeks."
    );
  }

  for (const week of weeks) {
    assertPrivateYahooRetrieval(
      leagueKey,
      week,
      now
    );
  }

  if (
    mode === "single-week" &&
    weeks.length !== 1
  ) {
    throw new Error(
      "Single-week retrieval requires one week."
    );
  }

  if (
    mode === "league-settings" &&
    weeks.length !== 0
  ) {
    throw new Error(
      "Settings retrieval does not accept weeks."
    );
  }

  if (
    mode === "multiweek" &&
    (
      weeks.length < 1 ||
      weeks.length >
        YAHOO_CENTRAL_BUDGET_POLICY
          .maximumPreviewWeeks
    )
  ) {
    throw new Error(
      "Multiweek retrieval exceeds preview limits."
    );
  }

  const metadataPath =
    `league/${leagueKey}`;

  const allowedPaths = [
    metadataPath,

    ...(mode === "league-settings"
      ? [`league/${leagueKey}/settings`]
      : weeks.map(
          week =>
            `league/${leagueKey}/scoreboard;week=${week}`
        )),
  ];

  const maximumRequests =
    mode === "multiweek"
      ? YAHOO_CENTRAL_BUDGET_POLICY
          .multiweekMaximum
      : mode === "league-settings"
        ? YAHOO_CENTRAL_BUDGET_POLICY
            .settingsMaximum
        : YAHOO_CENTRAL_BUDGET_POLICY
            .singleWeekMaximum;

  if (
    allowedPaths.length > maximumRequests
  ) {
    throw new Error(
      "Planned requests exceed the budget."
    );
  }

  const attemptedPaths = new Set<string>();

  let activePath: string | null = null;
  let activeStartedAt: number | null = null;

  let requestCount = 0;
  let completedCount = 0;
  let metadataCompleted = false;
  let stopped = false;
  let closed = false;

  let lastCompletedAt: number | null = null;

  function begin(
    path: string,
    timestamp = Date.now()
  ) {
    if (!Number.isFinite(timestamp)) {
      throw new Error(
        "Invalid request timestamp."
      );
    }

    if (stopped || closed) {
      throw new Error(
        "Request budget is closed."
      );
    }

    if (activePath !== null) {
      throw new Error(
        "Concurrent requests are prohibited."
      );
    }

    if (!allowedPaths.includes(path)) {
      throw new Error(
        "Unauthorized request path."
      );
    }

    if (
      path !== metadataPath &&
      !metadataCompleted
    ) {
      throw new Error(
        "League metadata must complete first."
      );
    }

    if (attemptedPaths.has(path)) {
      throw new Error(
        "Duplicate requests are prohibited."
      );
    }

    if (requestCount >= maximumRequests) {
      throw new Error(
        "Request budget exhausted."
      );
    }

    if (
      lastCompletedAt !== null &&
      timestamp - lastCompletedAt <
        YAHOO_CENTRAL_BUDGET_POLICY
          .minimumRequestIntervalMs
    ) {
      throw new Error(
        "Minimum request interval not satisfied."
      );
    }

    attemptedPaths.add(path);

    requestCount++;
    activePath = path;
    activeStartedAt = timestamp;
  }

  function complete(
    path: string,
    succeeded: boolean,
    timestamp = Date.now()
  ) {
    if (activePath !== path) {
      stopped = true;

      throw new Error(
        "Request completion does not match active request."
      );
    }

    const startedAt = activeStartedAt;

    activePath = null;
    activeStartedAt = null;

    if (
      !Number.isFinite(timestamp) ||
      startedAt === null ||
      timestamp < startedAt ||
      !succeeded ||
      closed ||
      stopped
    ) {
      stopped = true;
      return;
    }

    lastCompletedAt = timestamp;
    completedCount++;

    if (path === metadataPath) {
      metadataCompleted = true;
    }
  }

  function close() {
    closed = true;
  }

  function status() {
    return {
      mode,
      requestCount,
      completedCount,
      maximumRequests,

      plannedRequests:
        allowedPaths.length,

      remainingRequests:
        Math.max(
          0,
          maximumRequests - requestCount
        ),

      active: activePath !== null,
      metadataCompleted,
      stopped,
      closed,

      budgetRespected:
        requestCount <= maximumRequests,

      allPlannedRequestsCompleted:
        !stopped &&
        completedCount === allowedPaths.length,

      automaticRetries: false,
      historicalRetention: false,
      databaseWrites: 0,
    };
  }

  return {
    begin,
    complete,
    close,
    status,
  };
}