import { NextResponse } from "next/server";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  getAuthorizedYahooSeason,
} from "../../../../lib/yahoo-authorized-leagues";

import {
  retrievePrivateYahooScoreboard,
} from "../../../../lib/yahoo-private-scoreboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

const HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: HEADERS,
  });
}

export async function GET(request: Request) {
  try {
    const user = await commissioner();

    if (!user) {
      return respond({
        result: "DENIED",
        message: "Commissioner authentication required.",
      }, 401);
    }

    const url = new URL(request.url);

    const season = Number(
      url.searchParams.get("season") ?? "2026"
    );

    const week = Number(
      url.searchParams.get("week") ?? "12"
    );

    const league = getAuthorizedYahooSeason(
      season
    );

    if (
      !league ||
      !Number.isInteger(week) ||
      week < 1 ||
      week > league.maximumWeek
    ) {
      return respond({
        result: "INVALID_REQUEST",
        message: "Select an authorized season and week.",
      }, 400);
    }

    const scoreboard =
      await retrievePrivateYahooScoreboard(
        league.leagueKey,
        week
      );

    const teams = scoreboard.games.flatMap(
      game => [game.a, game.b]
    );

    const uniqueTeams = new Set(
      teams.map(team => team.key)
    );

    const validScores = teams.filter(
      team =>
        typeof team.points === "number" &&
        Number.isFinite(team.points)
    );

    const identityVerified =
      scoreboard.source === "yahoo" &&
      scoreboard.leagueKey === league.leagueKey &&
      scoreboard.season === season &&
      scoreboard.week === week;

    const coverageVerified =
      scoreboard.games.length === 5 &&
      teams.length === 10 &&
      uniqueTeams.size === 10 &&
      validScores.length === 10;

    const passed =
      identityVerified &&
      coverageVerified &&
      scoreboard.scoringFinal &&
      scoreboard.warnings.length === 0;

    return respond({
      test: "YAHOO_LIVE_DATA_VERIFICATION",

      result: passed
        ? "PASS"
        : "INCOMPLETE",

      checkedAt: new Date().toISOString(),

      source: scoreboard.source,
      season,
      week,

      verification: {
        realYahooDataRetrieved:
          scoreboard.source === "yahoo" &&
          scoreboard.games.length > 0,

        leagueIdentityVerified:
          identityVerified,

        matchupCount:
          scoreboard.games.length,

        teamCount:
          teams.length,

        uniqueTeamCount:
          uniqueTeams.size,

        validScoreCount:
          validScores.length,

        completeLeagueCoverage:
          coverageVerified,

        scoringFinal:
          scoreboard.scoringFinal,
      },

      safeguards: {
        commissionerOnly: true,
        historicalDataWrites: 0,
        automaticImportEnabled: false,
        aiRequests: 0,
        newslettersPublished: 0,
        leaguePublicationEnabled: false,
        authorizationSafeguardsPreserved: true,
      },

      warnings: scoreboard.warnings,

      expandedLicenseVerified: false,

      message: passed
        ? "Real Yahoo matchup data successfully retrieved and verified in memory."
        : "Yahoo responded, but complete data verification did not pass.",

      licensingNote:
        "Successful retrieval confirms technical API access, not expanded contractual permissions.",

      attribution:
        "Fantasy data provided by Yahoo Fantasy.",

    });

  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "";

    const httpStatus = message.match(
      /Yahoo API returned HTTP (\d{3})/
    );

    return respond({
      test: "YAHOO_LIVE_DATA_VERIFICATION",

      result: "FAILED",

      yahooHttpStatus: httpStatus
        ? Number(httpStatus[1])
        : null,

      message:
        "Live Yahoo data retrieval could not be completed. Check the commissioner Yahoo connection and the selected season.",

      historicalDataWrites: 0,
      expandedLicenseVerified: false,

    }, 502);
  }
}