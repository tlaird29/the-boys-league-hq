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
    assertPrivateYahooRetrieval(leagueKey, 1);

  const token =
    await yahooAccessToken(user.id);

  const allowedPaths = new Set([
    `league/${leagueKey}`,
    `league/${leagueKey}/settings`,
  ]);

  const requestedPaths = new Set<string>();

  const requestBudget = Math.min(
    YAHOO_SETTINGS_POLICY.maximumFantasyApiRequests,
    YAHOO_PRIVATE_ACCESS_POLICY.maximumRequestsPerPreview
  );

  let requestCount = 0;

  async function request(
    path: string
  ): Promise<unknown> {
    if (!allowedPaths.has(path)) {
      throw new Error(
        "Unauthorized Yahoo settings request."
      );
    }

    if (requestedPaths.has(path)) {
      throw new Error(
        "Duplicate Yahoo settings request."
      );
    }

    if (requestCount >= requestBudget) {
      throw new Error(
        "Yahoo request budget exhausted."
      );
    }

    assertPrivateYahooRetrieval(leagueKey, 1);

    if (requestCount > 0) {
      await new Promise<void>(
        resolve => setTimeout(resolve, 500)
      );
    }

    requestedPaths.add(path);
    requestCount++;

    const url = new URL(BASE_URL + path);

    url.searchParams.set("format", "json");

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

        signal: AbortSignal.timeout(10000),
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

    return payload;
  }

  const metadata = await request(
    `league/${leagueKey}`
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
    `league/${leagueKey}/settings`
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

    retrievedAt: new Date().toISOString(),

    fantasyApiRequests: requestCount,

    requestBudget,

    requestBudgetRespected:
      requestCount <= requestBudget,

    automaticRetries: false,

    persistentCache: false,

    historicalDataWrites: 0,
  };
}