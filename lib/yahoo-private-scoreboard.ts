import "server-only";

import { commissioner } from "./server-auth";
import { yahooAccessToken } from "./yahoo";

import {
  assertPrivateYahooRetrieval,
  YAHOO_PRIVATE_ACCESS_POLICY,
} from "./yahoo-authorized-leagues";

import {
  nodes,
  field,
  extractGames,
} from "./season-analysis";

import type {
  YahooScoreboard,
} from "./yahoo-scoreboard";

const BASE_URL =
  "https://fantasysports.yahooapis.com/fantasy/v2/";

export async function retrievePrivateYahooScoreboard(
  leagueKey: string,
  week: number
): Promise<YahooScoreboard> {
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

  const token = await yahooAccessToken(user.id);

  let requests = 0;

  async function request(
    path: string
  ): Promise<unknown> {
    assertPrivateYahooRetrieval(
      leagueKey,
      week
    );

    const allowedPaths = [
      `league/${leagueKey}`,
      `league/${leagueKey}/scoreboard;week=${week}`,
    ];

    if (!allowedPaths.includes(path)) {
      throw new Error(
        "Yahoo request path is not authorized."
      );
    }

    if (
      requests >=
      YAHOO_PRIVATE_ACCESS_POLICY
        .maximumRequestsPerPreview
    ) {
      throw new Error(
        "Yahoo request budget exhausted."
      );
    }

    requests++;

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
        "Yahoo request could not be completed."
      );
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          "Yahoo rate limit reached. " +
          "Wait before requesting another preview."
        );
      }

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

  const metadata = await request(
    `league/${leagueKey}`
  );

  const returnedKey = field(
    metadata,
    "league_key"
  );

  const leagueName = field(
    metadata,
    "name"
  );

  const season = Number(
    field(metadata, "season")
  );

  if (
    returnedKey !== authorized.leagueKey ||
    season !== authorized.season ||
    leagueName?.trim().toUpperCase() !==
      authorized.name.toUpperCase()
  ) {
    throw new Error(
      "Yahoo league identity could not be verified."
    );
  }

  const scoreboard = await request(
    `league/${leagueKey}/scoreboard;week=${week}`
  );

  if (
    field(scoreboard, "league_key") !==
    leagueKey
  ) {
    throw new Error(
      "Yahoo returned an unexpected league."
    );
  }

  const matchups = nodes(scoreboard)
    .filter(
      item =>
        item.matchup &&
        typeof item.matchup === "object"
    )
    .map(item => item.matchup);

  if (matchups.length === 0) {
    throw new Error(
      "No matchup information is available."
    );
  }

  const correctWeek = matchups.every(
    matchup =>
      Number(field(matchup, "week")) === week
  );

  if (!correctWeek) {
    throw new Error(
      "Yahoo returned an unexpected matchup week."
    );
  }

  const games = extractGames(
    scoreboard,
    week
  );

  const teamKeys = games.flatMap(
    game => [game.a.key, game.b.key]
  );

  if (
    !teamKeys.every(
      key => key.startsWith(`${leagueKey}.t.`)
    )
  ) {
    throw new Error(
      "Unexpected fantasy team identity."
    );
  }

  const warnings: string[] = [];

  const uniqueTeams =
    new Set(teamKeys).size === teamKeys.length;

  const completeScores =
    games.length > 0 &&
    games.length === matchups.length;

  const allCompleted = matchups.every(
    matchup =>
      field(matchup, "status") === "postevent" ||
      field(matchup, "is_completed") === "1"
  );

  if (!uniqueTeams) {
    warnings.push(
      "Duplicate team appearances detected."
    );
  }

  if (!completeScores) {
    warnings.push(
      "Some matchup scores may be missing."
    );
  }

  if (!allCompleted) {
    warnings.push(
      "Not every matchup is confirmed complete."
    );
  }

  if (teamKeys.length !== 10) {
    warnings.push(
      "Fewer or more than ten team appearances " +
      "were returned. League-wide award coverage " +
      "cannot be confirmed."
    );
  }

  const scoringFinal =
    correctWeek &&
    uniqueTeams &&
    completeScores &&
    allCompleted;

  return {
    source: "yahoo",
    leagueKey,
    leagueName: authorized.name,
    season,
    week,
    retrievedAt: new Date().toISOString(),
    scoringFinal,
    games,
    warnings,
  };
}