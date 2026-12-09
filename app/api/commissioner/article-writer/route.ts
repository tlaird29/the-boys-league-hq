
import {
  NextResponse,
} from "next/server";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  analyzeWeek,
} from "../../../../lib/matchup-analysis";

import {
  analyzeClutchImpact,
} from "../../../../lib/clutch-impact";

import {
  testWeekData,
} from "../../../../lib/test-week-data";

import {
  testGameTimings,
} from "../../../../lib/test-game-timings";

import {
  getHistoricalAccessPolicy,
} from "../../../../lib/historical-access-policy";

import {
  generateNewsletterArticle,
} from "../../../../lib/newsletter-article-generation";

import {
  createNewsletterOpenAIProvider,
} from "../../../../lib/newsletter-openai-provider";

import type {
  NewsletterHistoricalAdapterInput,
} from "../../../../lib/newsletter-historical-adapters";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 60;

const TEST_MANAGER_IDS:
  Record<string, string> = {
    cade: "cade-burnham",
    caleb: "caleb-burnham",
    tyler: "tyler-laird",
    hunterc: "hunter-crownover",
    lane: "lane-lehman",
    cody: "cody-carpenter",
    kyler: "kyler-landa",
    braden: "braden-riley",
    hunterk: "hunter-kovick",
    tylerg: "tyler-gay",
  };

function result(
  data: Record<string, unknown>,
  status = 200
) {

  return NextResponse.json(data, {
    status,

    headers: {
      "Cache-Control":
        "private, no-store",
    },
  });
}

export async function POST() {

  const user =
    await commissioner();

  if (!user) {

    return result(
      {
        error:
          "Commissioner login required.",
      },
      403
    );
  }

  const apiKey =
    process.env.OPENAI_API_KEY;

  if (!apiKey) {

    return result(
      {
        error:
          "OPENAI_API_KEY is missing in Vercel.",
      },
      503
    );
  }

  try {

    const analysis =
      analyzeWeek(testWeekData);

    const clutch =
      analyzeClutchImpact(
        testWeekData,
        analysis,
        testGameTimings
      );

    if (!analysis.scoringFinal) {

      return result(
        {
          error:
            "Weekly scoring is not final.",
        },
        409
      );
    }

    const facts = {

      season: analysis.season,

      week: analysis.week,

      source: analysis.source,

      scoringFinal:
        analysis.scoringFinal,

      fictional: true,

      rosterCoverage:
        "Some fictional test rosters are incomplete.",

      editorialRules: [
        "Do not describe fictional test scores as actual league results.",
        "Do not invent missing players.",
        "Do not invent playoff implications.",
        "Game windows are not scoring chronology.",
        "Most impactful is different from highest scorer.",
        "Use only supported calculations.",
      ],

      leagueLore: [
        "Tyler is the commissioner.",
        "Cade and Caleb are brothers.",
        "Lane, Cody and Caleb are roommates.",
        "Tyler and Hunter C. are cousins.",
        "Braden is known for terrible trade offers.",
        "Kyler is a frequent target of friendly jokes.",
        "Tyler G. balances family life and fantasy.",
      ],

      goat: analysis.goat,

      bum: analysis.bum,

      matchups:
        analysis.matchups.map(
          (matchup, index) => {

            const impact =
              clutch.matchups.find(
                item =>
                  item.matchupId ===
                  matchup.id
              );

            return {

              sectionId:
                `matchup-${index + 1}`,

              home: matchup.home,

              away: matchup.away,

              homeScore:
                matchup.homeScore,

              awayScore:
                matchup.awayScore,

              winner: matchup.winner,

              loser: matchup.loser,

              margin: matchup.margin,

              mostImpactful:
                impact?.mostImpactful ??
                null,

              highestScorer:
                impact?.topScorer ??
                null,

              biggestBust:
                matchup.biggestBust,

              overperformers:
                matchup.overperformers,

              underperformers:
                matchup.underperformers,

              benchOpportunities:
                matchup.benchOpportunities
                  .slice(0, 3),

              positionalAdvantages:
                matchup.positionalAdvantages
                  .slice(0, 3),

              gameWindows:
                impact?.gameTimeline ??
                [],

              confirmedComeback:
                impact?.confirmedComeback ??
                null,
            };
          }
        ),
    };

    const matchups =
      testWeekData.matchups.map(
        matchup => ({

          matchupId: matchup.id,

          managerIds: [
            TEST_MANAGER_IDS[
              matchup.home.id
            ],
            TEST_MANAGER_IDS[
              matchup.away.id
            ],
          ],

          season: analysis.season,

          week: analysis.week,
        })
      );

    if (
      matchups.some(
        matchup =>
          matchup.managerIds.some(
            managerId => !managerId
          )
      )
    ) {

      throw new Error(
        "Fictional manager mapping is incomplete."
      );
    }

    const historical:
      NewsletterHistoricalAdapterInput = {

        mode: "fictional",

        permissions:
          getHistoricalAccessPolicy()
            .permissions,

        matchups,

        sources: {

          games: [],

          currentGames: [],

          careerCoverageVerified:
            false,

          matchupCoverageVerified:
            false,
        },

        editorialMemory: {

          storylineHistory: [],

          recentOpenings: [],

          recentPunchlines: [],

          editionCount: 0,
        },
      };

    const entityNames =
      testWeekData.matchups.flatMap(
        matchup => [

          matchup.home.manager,

          matchup.away.manager,

          matchup.home.name,

          matchup.away.name,

          ...matchup.home.players.map(
            player => player.name
          ),

          ...matchup.away.players.map(
            player => player.name
          ),
        ]
      );

    const generation =
      await generateNewsletterArticle(
        {

          historical,

          weeklyFacts: facts,

          entityNames,
        },

        createNewsletterOpenAIProvider(
          apiKey
        )
      );

    if (
      generation.status !== "ready"
    ) {

      return result(
        {

          error: generation.reason,

          attempts:
            generation.attempts,

          published: false,
        },

        generation.status === "blocked"
          ? 403
          : 502
      );
    }

    return result({

      success: true,

      warning:
        "FICTIONAL TEST ARTICLE — NOT FOR PUBLICATION",

      year: analysis.season,

      week: analysis.week,

      sections:
        generation.sections,

      analysisSummary: {

        matchupCount:
          analysis.matchups.length,

        goat: analysis.goat,

        bum: analysis.bum,
      },

      editorialReview: {

        passed: true,

        attempts:
          generation.attempts,

        regenerated:
          generation.attempts > 1,

        storylineKeys:
          generation.storylineKeys,

        punchlineCount:
          generation.punchlines.length,

        historicalMemoryLoaded:
          false,
      },

      published: false,

      productionProcessing: false,
    });

  } catch (error) {

    console.error(
      "Article writer failed:",

      error instanceof Error
        ? error.message
        : "Unexpected error."
    );

    return result(
      {

        error:
          "The article could not be generated or validated. Check Vercel function logs.",
      },
      500
    );
  }
}
