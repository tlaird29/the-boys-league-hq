import "server-only";

import { commissioner } from "./server-auth";
import { yahooAccessToken } from "./yahoo";

import {
  assertPrivateYahooRetrieval,
  YAHOO_PRIVATE_ACCESS_POLICY,
} from "./yahoo-authorized-leagues";

import {
  createYahooRequestCoordinator,
  YAHOO_REQUEST_POLICY,
} from "./yahoo-request-coordinator";

import {
  extractYahooPostseasonWeek,
} from "./yahoo-playoff-evidence-extraction";

import { field } from "./season-analysis";

const BASE_URL =
  "https://fantasysports.yahooapis.com/fantasy/v2/";

export async function verifyPrivateYahooPlayoffWeek(
  leagueKey: string,
  week: number
) {
  const user = await commissioner();

  if (!user) {
    throw new Error(
      "Commissioner authentication required."
    );
  }

  const authorized =
    assertPrivateYahooRetrieval(
      leagueKey,
      week
    );

  const requestBudget =
    YAHOO_PRIVATE_ACCESS_POLICY
      .maximumRequestsPerPreview;

  if (requestBudget < 2) {
    throw new Error(
      "Insufficient private retrieval budget."
    );
  }

  const token =
    await yahooAccessToken(user.id);

  let fantasyApiRequests = 0;

  const coordinator =
    createYahooRequestCoordinator(
      leagueKey,
      [week],

      async path => {
        if (
          fantasyApiRequests >= requestBudget
        ) {
          throw new Error(
            "Private preview request budget exhausted."
          );
        }

        const allowedPaths = [
          `league/${leagueKey}`,
          `league/${leagueKey}/scoreboard;week=${week}`,
        ];

        if (!allowedPaths.includes(path)) {
          throw new Error(
            "Unauthorized playoff request path."
          );
        }

        const url = new URL(BASE_URL + path);

        url.searchParams.set(
          "format",
          "json"
        );

        fantasyApiRequests++;

        const response = await fetch(url, {
          method: "GET",

          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },

          cache: "no-store",
          redirect: "error",

          signal: AbortSignal.timeout(
            YAHOO_REQUEST_POLICY
              .requestTimeoutMs
          ),
        });

        if (response.status === 429) {
          throw new Error(
            "Yahoo rate limit reached. " +
            "Wait before requesting another preview."
          );
        }

        if (!response.ok) {
          throw new Error(
            `Yahoo API returned HTTP ${response.status}.`
          );
        }

        const payload: unknown =
          await response.json();

        if (
          !payload ||
          typeof payload !== "object" ||
          !("fantasy_content" in payload)
        ) {
          throw new Error(
            "Unexpected Yahoo response."
          );
        }

        return payload;
      }
    );

  try {
    const metadata =
      await coordinator.request(
        `league/${leagueKey}`
      );

    const leagueIdentityVerified =
      field(metadata, "league_key") ===
        authorized.leagueKey &&

      Number(field(metadata, "season")) ===
        authorized.season &&

      field(metadata, "name")
        ?.trim()
        .toUpperCase() ===
        authorized.name.toUpperCase();

    if (!leagueIdentityVerified) {
      throw new Error(
        "Yahoo league identity could not be verified."
      );
    }

    const scoreboard =
      await coordinator.request(
        `league/${leagueKey}/scoreboard;week=${week}`
      );

    const evidence =
      extractYahooPostseasonWeek({
        leagueKey,
        week,
        payload: scoreboard,
      });

    const report = coordinator.status();

    if (
      !report.budgetRespected ||
      !report.allPlannedRequestsCompleted ||
      fantasyApiRequests > requestBudget
    ) {
      throw new Error(
        "Playoff retrieval budget verification failed."
      );
    }

    return {
      season: authorized.season,
      leagueKey,
      week,

      leagueIdentityVerified:
        leagueIdentityVerified &&
        evidence.leagueIdentityVerified,

      weekVerified:
        evidence.weekVerified,

      evidenceComplete:
        evidence.evidenceComplete,

      observedMatchupCount:
        evidence.observedMatchupCount,

      extractedMatchupCount:
        evidence.extractedMatchupCount,

      championshipMatchupCount:
        evidence.championshipMatchupCount,

      consolationMatchupCount:
        evidence.consolationMatchupCount,

      unknownBracketCount:
        evidence.matchups.filter(
          matchup =>
            matchup.bracket === "unknown"
        ).length,

      completedMatchupCount:
        evidence.matchups.filter(
          matchup => matchup.completed
        ).length,

      officialWinnerCount:
        evidence.matchups.filter(
          matchup =>
            matchup.officialWinnerTeamKey !== null
        ).length,

      issues: evidence.issues,

      fantasyApiRequests,
      requestBudget,

      requestBudgetRespected:
        fantasyApiRequests <= requestBudget,

      liveSourceSampleRetrieved: true,

      sampleExtractionVerified:
        evidence.evidenceComplete,

      sourceSchemaFullyVerified: false,

      officialChampionshipVerified: false,
      championshipPublicationAuthorized: false,

      fullSeasonRetrievalEnabled: false,
      historicalRetention: false,
      publicationEnabled: false,

      historicalDataWrites: 0,
      rawPayloadReturned: false,

      retrievedAt:
        new Date().toISOString(),
    };
  } finally {
    coordinator.close();
  }
}