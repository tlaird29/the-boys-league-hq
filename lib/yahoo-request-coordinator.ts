import {
  createYahooRequestBudget,
  YAHOO_CENTRAL_BUDGET_POLICY,
} from "./yahoo-request-budget";

export const YAHOO_REQUEST_POLICY = Object.freeze({
  version: "1.1.1",
  maximumWeeksPerRequest: 3,
  maximumRequestsPerSession: 4,
  maximumConcurrentRequests: 1,
  minimumRequestIntervalMs:
    YAHOO_CENTRAL_BUDGET_POLICY.minimumRequestIntervalMs,
  requestTimeoutMs: 10000,
  automaticRetries: false,
  persistentCache: false,
  historicalRetention: false,
  automaticRetrieval: false,
});

export type YahooRequestTransport = (
  path: string
) => Promise<unknown>;

async function waitUntilRequestAllowed(
  lastCompletedAt: number
) {
  const earliestRequestAt =
    lastCompletedAt +
    YAHOO_REQUEST_POLICY.minimumRequestIntervalMs;

  while (Date.now() < earliestRequestAt) {
    const remaining =
      earliestRequestAt - Date.now();

    await new Promise<void>(resolve =>
      setTimeout(
        resolve,
        Math.max(1, remaining + 5)
      )
    );
  }
}

export function createYahooRequestCoordinator(
  leagueKey: string,
  weeks: readonly number[],
  transport: YahooRequestTransport,
  now = new Date()
) {
  if (
    weeks.length < 1 ||
    weeks.length >
      YAHOO_REQUEST_POLICY.maximumWeeksPerRequest
  ) {
    throw new Error(
      "Invalid retrieval session size."
    );
  }

  const budget = createYahooRequestBudget({
    mode: weeks.length === 1
      ? "single-week"
      : "multiweek",
    leagueKey,
    weeks,
    now,
  });

  const metadataPath =
    `league/${leagueKey}`;

  const allowedPaths = new Set([
    metadataPath,
    ...weeks.map(
      week =>
        `league/${leagueKey}/scoreboard;week=${week}`
    ),
  ]);

  const requestedPaths = new Set<string>();

  let metadataRetrieved = false;
  let active = false;
  let stopped = false;
  let closed = false;

  let lastCompletedAt: number | null = null;

  async function request(path: string) {
    if (closed || stopped) {
      throw new Error(
        "Yahoo retrieval session is closed."
      );
    }

    if (active) {
      throw new Error(
        "Concurrent Yahoo requests are prohibited."
      );
    }

    if (!allowedPaths.has(path)) {
      throw new Error(
        "Unauthorized Yahoo request path."
      );
    }

    if (
      path !== metadataPath &&
      !metadataRetrieved
    ) {
      throw new Error(
        "League metadata must be retrieved first."
      );
    }

    if (requestedPaths.has(path)) {
      throw new Error(
        "Duplicate Yahoo request prohibited."
      );
    }

    active = true;

    let requestStarted = false;

    try {
      if (lastCompletedAt !== null) {
        await waitUntilRequestAllowed(
          lastCompletedAt
        );
      }

      if (closed || stopped) {
        throw new Error(
          "Yahoo retrieval session was stopped."
        );
      }

      budget.begin(path, Date.now());

      requestStarted = true;

      requestedPaths.add(path);

      const result = await transport(path);

      if (closed || stopped) {
        throw new Error(
          "Yahoo retrieval session was stopped."
        );
      }

      const completedAt = Date.now();

      budget.complete(
        path,
        true,
        completedAt
      );

      lastCompletedAt = completedAt;

      requestStarted = false;

      if (path === metadataPath) {
        metadataRetrieved = true;
      }

      return result;
    } catch (error) {
      if (requestStarted) {
        budget.complete(path, false);
      }

      stopped = true;

      budget.close();

      throw error;
    } finally {
      active = false;
    }
  }

  function close() {
    closed = true;

    budget.close();

    requestedPaths.clear();
  }

  function status() {
    const report = budget.status();

    return {
      requestCount:
        report.requestCount,

      maximumRequests:
        report.maximumRequests,

      metadataRetrieved,
      active,
      stopped,
      closed,

      persistentCache: false,
      databaseWrites: 0,

      centralizedBudgetEnforced: true,

      budgetRespected:
        report.budgetRespected,

      plannedRequests:
        report.plannedRequests,

      completedRequests:
        report.completedCount,

      allPlannedRequestsCompleted:
        report.allPlannedRequestsCompleted,

      automaticRetries: false,
      historicalRetention: false,
    };
  }

  return {
    request,
    close,
    status,
  };
}