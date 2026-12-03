import {
  assertPrivateYahooRetrieval,
} from "./yahoo-authorized-leagues";

export const YAHOO_REQUEST_POLICY = Object.freeze({
  version: "1.0.0",
  maximumWeeksPerRequest: 3,
  maximumRequestsPerSession: 4,
  maximumConcurrentRequests: 1,
  minimumRequestIntervalMs: 500,
  requestTimeoutMs: 10000,
  automaticRetries: false,
  persistentCache: false,
  historicalRetention: false,
  automaticRetrieval: false,
});

export type YahooRequestTransport = (
  path: string
) => Promise<unknown>;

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

  const authorizedWeeks = new Set(weeks);

  if (authorizedWeeks.size !== weeks.length) {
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

  let requestCount = 0;
  let metadataRetrieved = false;
  let active = false;
  let stopped = false;
  let closed = false;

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

    if (
      requestCount >=
      YAHOO_REQUEST_POLICY
        .maximumRequestsPerSession
    ) {
      throw new Error(
        "Yahoo request budget exhausted."
      );
    }

    active = true;

    try {
      if (requestCount > 0) {
        await new Promise<void>(
          resolve =>
            setTimeout(
              resolve,
              YAHOO_REQUEST_POLICY
                .minimumRequestIntervalMs
            )
        );
      }

      if (closed || stopped) {
        throw new Error(
          "Yahoo retrieval session was stopped."
        );
      }

      requestCount++;
      requestedPaths.add(path);

      const result = await transport(path);

      if (closed || stopped) {
        throw new Error(
          "Yahoo retrieval session was stopped."
        );
      }

      if (path === metadataPath) {
        metadataRetrieved = true;
      }

      return result;
    } catch (error) {
      stopped = true;
      throw error;
    } finally {
      active = false;
    }
  }

  function close() {
    closed = true;
    requestedPaths.clear();
  }

  function status() {
    return {
      requestCount,
      maximumRequests:
        YAHOO_REQUEST_POLICY
          .maximumRequestsPerSession,
      metadataRetrieved,
      active,
      stopped,
      closed,
      persistentCache: false,
      databaseWrites: 0,
    };
  }

  return {
    request,
    close,
    status,
  };
}