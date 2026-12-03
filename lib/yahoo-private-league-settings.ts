import "server-only";

import { commissioner } from "./server-auth";
import { yahooAccessToken } from "./yahoo";

import {
  assertPrivateYahooRetrieval,
  YAHOO_PRIVATE_ACCESS_POLICY,
} from "./yahoo-authorized-leagues";

import {
  validateYahooLeagueSettings,
  YAHOO_SETTINGS_POLICY,
} from "./yahoo-league-settings";

import {
  extractYahooStatDefinitions,
  reconcileYahooScoringDefinitions,
} from "./yahoo-scoring-definitions";

import {
  createYahooRequestBudget,
  YAHOO_CENTRAL_BUDGET_POLICY,
} from "./yahoo-request-budget";

import { field } from "./season-analysis";

const BASE_URL =
  "https://fantasysports.yahooapis.com/fantasy/v2/";

export async function retrievePrivateYahooLeagueSettings(
  leagueKey: string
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
      1
    );

  const budget = createYahooRequestBudget({
    mode: "league-settings",
    leagueKey,
  });

  const requestBudget = Math.min(
    YAHOO_SETTINGS_POLICY
      .maximumFantasyApiRequests,

    YAHOO_PRIVATE_ACCESS_POLICY
      .maximumRequestsPerPreview,

    budget.status().maximumRequests
  );

  if (
    requestBudget < 2 ||
    budget.status().plannedRequests >
      requestBudget
  ) {
    budget.close();

    throw new Error(
      "Yahoo settings request budget is insufficient."
    );
  }

  async function request(
    path: string,
    token: string
  ): Promise<unknown> {
    assertPrivateYahooRetrieval(
      leagueKey,
      1
    );

    const requestCount =
      budget.status().requestCount;

    if (requestCount >= requestBudget) {
      throw new Error(
        "Yahoo settings request budget exhausted."
      );
    }

    if (requestCount > 0) {
      await new Promise<void>(
        resolve =>
          setTimeout(
            resolve,
            YAHOO_CENTRAL_BUDGET_POLICY
              .minimumRequestIntervalMs
          )
      );
    }

    budget.begin(path);

    try {
      const url = new URL(
        BASE_URL + path
      );

      url.searchParams.set(
        "format",
        "json"
      );

      let response: Response;

      try {
        response = await fetch(url, {
          method: "GET",

          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },

          cache: "no-store",
          redirect: "error",

          signal: AbortSignal.timeout(
            YAHOO_CENTRAL_BUDGET_POLICY
              .requestTimeoutMs
          ),
        });
      } catch {
        throw new Error(
          "Yahoo settings request could not be completed."
        );
      }

      if (response.status === 429) {
        throw new Error(
          "Yahoo rate limit reached. " +
          "Wait before requesting another season."
        );
      }

      if (!response.ok) {
        throw new Error(
          `Yahoo settings API returned HTTP ${response.status}.`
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
          "Unexpected Yahoo settings response."
        );
      }

      budget.complete(path, true);

      return payload;
    } catch (error) {
      budget.complete(path, false);

      throw error;
    }
  }

  try {
    const token =
      await yahooAccessToken(user.id);

    const metadata = await request(
      `league/${leagueKey}`,
      token
    );

    if (
      field(metadata, "league_key") !==
        authorized.leagueKey ||

      Number(field(metadata, "season")) !==
        authorized.season ||

      field(metadata, "name")
        ?.trim()
        .toUpperCase() !==
        authorized.name.toUpperCase()
    ) {
      throw new Error(
        "Yahoo league identity could not be verified."
      );
    }

    const settings = await request(
      `league/${leagueKey}/settings`,
      token
    );

    const result =
      validateYahooLeagueSettings(
        leagueKey,
        metadata,
        settings
      );

    const extracted =
      extractYahooStatDefinitions(settings);

    const reconciled =
      reconcileYahooScoringDefinitions(
        result.scoring.modifiers,
        extracted.definitions
      );

    const extractionClean =
      extracted.invalidEntries === 0 &&
      result.scoring.invalidEntries === 0 &&
      result.scoring.uniqueScoringModifiers;

    const sourceDefinitionsAvailable =
      extracted.definitions.length > 0;

    const allDefinitionsVerified =
      extractionClean &&
      sourceDefinitionsAvailable &&
      reconciled.allModifierDefinitionsReconciled;

    const fullPprVerified =
      extractionClean &&
      reconciled.fullPprVerified;

    const sixPointPassingTouchdownsVerified =
      extractionClean &&
      reconciled.sixPointPassingTouchdownsVerified;

    const report = budget.status();

    if (
      !report.allPlannedRequestsCompleted ||
      !report.budgetRespected ||
      report.requestCount > requestBudget
    ) {
      throw new Error(
        "Yahoo settings request verification failed."
      );
    }

    return {
      ...result,

      scoringDefinitions: {
        ...reconciled,

        source:
          "live-yahoo-league-settings" as const,

        sourceDefinitionsAvailable,

        definitionCount:
          extracted.definitions.length,

        definitionContainerCount:
          extracted.containerCount,

        invalidDefinitionEntries:
          extracted.invalidEntries,

        allDefinitionsVerified,

        fullPprVerified,

        sixPointPassingTouchdownsVerified,

        expectedCoreScoringVerified:
          fullPprVerified &&
          sixPointPassingTouchdownsVerified,

        liveYahooEvidenceVerified:
          allDefinitionsVerified,

        additionalFantasyApiRequests: 0,

        historicalRetention: false,
        publicationEnabled: false,
      },

      retrievedAt:
        new Date().toISOString(),

      fantasyApiRequests:
        report.requestCount,

      requestBudget,

      requestBudgetRespected:
        report.budgetRespected &&
        report.requestCount <= requestBudget,

      centralizedBudgetEnforced: true,

      allPlannedRequestsCompleted:
        report.allPlannedRequestsCompleted,

      automaticRetries: false,

      persistentCache: false,

      historicalDataWrites: 0,
    };
  } finally {
    budget.close();
  }
}