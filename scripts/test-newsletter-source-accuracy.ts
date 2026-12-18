import assert from "node:assert/strict";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  ACTIVE_MANAGERS,
} from "../lib/league-managers";

import {
  getHistoricalAccessPolicy,
} from "../lib/historical-access-policy";

import {
  buildNewsletterSourceInput,
  newsletterSourceReference,
  newsletterSlotCompatible,
  validateNewsletterSourcePayload,
  loadVerifiedNewsletterInput,
  type NewsletterSourcePayload,
} from "../lib/newsletter-verified-source-loader";

import {
  ARTICLE_SECTION_IDS,
  type ArticleSection,
} from "../lib/newsletter-article-generation";

import {
  reviewNewsletterFacts,
} from "../lib/newsletter-factual-review";

import {
  matchesReviewedDraft,
  runNewsletterGenerationPipeline,
} from "../lib/newsletter-generation-pipeline";

import {
  getNewsletterDraftRevision,
} from "../lib/newsletter-draft-revision";

import {
  registerVerifiedNewsletter,
  validNewsletterRegistration,
} from "../lib/newsletter-schedule-registration";

import {
  evaluateForwardOnlyNewsletter,
  type NewsletterWeekEvidence,
} from "../lib/newsletter-forward-only";

import type {
  NewsletterEditorialMemory,
} from "../lib/newsletter-editorial-memory";

import type {
  FantasyTeam,
} from "../lib/matchup-analysis";

const evidence: NewsletterWeekEvidence = {
  year: 2020,
  week: 3,
  scheduledEditionDate: "2020-09-30",
  sourceVerified: true,
  scoringFinal: true,
  seasonActive: true,
};

const now =
  new Date("2020-09-30T16:00:00Z");

const memory: NewsletterEditorialMemory = {
  storylineHistory: [],
  recentPunchlines: [],
  recentOpenings: [],
  editionCount: 0,
};

const permissions =
  getHistoricalAccessPolicy().permissions;

const scores = [
  120,
  120,
  105,
  100,
  115,
  95,
  110,
  90,
  80,
  80,
];

let passed = 0;

let failed = 0;

let externalFetches = 0;

let databaseAttempts = 0;

const originalFetch =
  globalThis.fetch;

function fixture(): NewsletterSourcePayload {
  const teams: FantasyTeam[] =
    ACTIVE_MANAGERS.map(
      (_, index) => ({
        id: `fictional-team-${index}`,

        name:
          `Fictional Team ${index + 1}`,

        // Source assembly must replace
        // untrusted manager display names.
        manager:
          "Untrusted Display Name",

        players: [
          {
            id: `player-${index}-qb`,
            name: `Fictional QB ${index}`,
            position: "QB",
            slot: "QB",
            points: 30,
            projected: 25,
            starter: true,
          },

          {
            id: `player-${index}-rb`,
            name: `Fictional RB ${index}`,
            position: "RB",
            slot: "RB",
            points: scores[index] - 30,
            projected: null,
            starter: true,
          },

          {
            id: `player-${index}-bench`,
            name: `Fictional Bench ${index}`,
            position: "WR",
            slot: "BN",
            points: 15,
            projected: null,
            starter: false,
          },
        ],
      })
    );

  return {
    weekData: {
      season: evidence.year,
      week: evidence.week,

      // Fictional data matching the
      // Yahoo source payload structure.
      // No Yahoo request is performed.
      source: "yahoo",

      scoringFinal: true,

      matchups: Array.from(
        { length: 5 },

        (_, index) => ({
          id: `fictional-game-${index}`,

          home: teams[index * 2],

          away: teams[index * 2 + 1],
        })
      ),
    },

    officialTeams:
      teams.map(
        (team, index) => ({
          teamId: team.id,

          managerId:
            ACTIVE_MANAGERS[index].id,

          score: scores[index],
        })
      ),
  };
}

function assemble(
  payload = fixture(),
  sourceReference =
    newsletterSourceReference(payload)
) {
  return buildNewsletterSourceInput({
    payload,
    sourceReference,
    evidence,
    mode: "fictional",
    permissions,
    editorialMemory: memory,
  });
}

const sections: ArticleSection[] =
  ARTICLE_SECTION_IDS.map(
    (id, index) => ({
      id,

      title:
        index === 0
          ? "FICTIONAL WEEKLY REHEARSAL"
          : "",

      body:
        index === 7
          ? "The fictional edition concludes without publishing any actual league content. ICE TF UP! 🏈"
          : "This fictional article section contains sufficient text to exercise the newsletter review framework.",
    })
  );

const draft = {
  id: "fictional-reviewed-draft",
  year: evidence.year,
  week: evidence.week,
  status: "draft",
  updated_at: now.toISOString(),
  sections,
  history: [],
};

const identity = {
  year: evidence.year,
  week: evidence.week,
  draftId: draft.id,

  revision:
    getNewsletterDraftRevision(draft),
};

const registration = {
  identity,

  sourceReference:
    newsletterSourceReference(
      fixture()
    ),

  sourceVerified: true,
  scoringFinal: true,
  articleValidated: true,

  deliveryDate:
    evidence.scheduledEditionDate,
};

const blockedClient = {
  from() {
    databaseAttempts++;

    throw new Error(
      "Database access prohibited."
    );
  },

  rpc() {
    databaseAttempts++;

    throw new Error(
      "Database mutation prohibited."
    );
  },
} as unknown as SupabaseClient;

async function test(
  name: string,
  execute: () => void | Promise<void>
) {
  try {
    await execute();

    passed++;

    console.log(
      `PASS: ${name}`
    );

  } catch (error) {
    failed++;

    console.error(
      `FAIL: ${name}`,
      error instanceof Error
        ? error.message
        : String(error)
    );
  }
}

async function main() {

  globalThis.fetch = async () => {
    externalFetches++;

    throw new Error(
      "External fetch prohibited."
    );
  };

  await test(
    "Complete ten-team source validates",
    () => {
      assert.equal(
        validateNewsletterSourcePayload(
          fixture(),
          evidence
        ),

        true
      );
    }
  );

  await test(
    "Duplicate manager is rejected",
    () => {
      const payload = fixture();

      payload.officialTeams[1].managerId =
        payload.officialTeams[0].managerId;

      assert.equal(
        validateNewsletterSourcePayload(
          payload,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Missing matchup is rejected",
    () => {
      const payload = fixture();

      payload.weekData.matchups.pop();

      assert.equal(
        validateNewsletterSourcePayload(
          payload,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Official score mismatch is rejected",
    () => {
      const payload = fixture();

      payload.officialTeams[0].score += 1;

      assert.equal(
        validateNewsletterSourcePayload(
          payload,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Duplicate player across teams is rejected",
    () => {
      const payload = fixture();

      payload.weekData.matchups[0]
        .away.players[0].id =
          payload.weekData.matchups[0]
            .home.players[0].id;

      assert.equal(
        validateNewsletterSourcePayload(
          payload,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Unverified source is rejected",
    () => {
      assert.equal(
        validateNewsletterSourcePayload(
          fixture(),
          {
            ...evidence,
            sourceVerified: false,
          }
        ),

        false
      );
    }
  );

  await test(
    "Unfinished scoring is rejected",
    () => {
      assert.equal(
        validateNewsletterSourcePayload(
          fixture(),
          {
            ...evidence,
            scoringFinal: false,
          }
        ),

        false
      );
    }
  );

  await test(
    "Wrong season or week is rejected",
    () => {
      assert.equal(
        validateNewsletterSourcePayload(
          fixture(),
          {
            ...evidence,
            week: 4,
          }
        ),

        false
      );
    }
  );

  await test(
    "Fixed position eligibility is enforced",
    () => {
      assert.equal(
        newsletterSlotCompatible(
          "QB",
          "QB",
          true
        ),

        true
      );

      assert.equal(
        newsletterSlotCompatible(
          "QB",
          "RB",
          true
        ),

        false
      );

      assert.equal(
        newsletterSlotCompatible(
          "WR",
          "QB",
          true
        ),

        false
      );
    }
  );

  await test(
    "FLEX and SUPERFLEX rules are correct",
    () => {
      assert.equal(
        newsletterSlotCompatible(
          "RB",
          "FLEX",
          true
        ),

        true
      );

      assert.equal(
        newsletterSlotCompatible(
          "QB",
          "FLEX",
          true
        ),

        false
      );

      assert.equal(
        newsletterSlotCompatible(
          "QB",
          "SUPERFLEX",
          true
        ),

        true
      );

      assert.equal(
        newsletterSlotCompatible(
          "K",
          "SUPERFLEX",
          true
        ),

        false
      );
    }
  );

  await test(
    "Bench scoring cannot enter official totals",
    () => {
      const payload = fixture();

      payload.weekData.matchups[0]
        .home.players[2].starter = true;

      assert.equal(
        validateNewsletterSourcePayload(
          payload,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Compatible projections may be unavailable",
    () => {
      assert.equal(
        validateNewsletterSourcePayload(
          fixture(),
          evidence
        ),

        true
      );

      const payload = fixture();

      payload.weekData.matchups[0]
        .home.players[0].projected =
          Number.NaN;

      assert.equal(
        validateNewsletterSourcePayload(
          payload,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Source fingerprint is stable across object ordering",
    () => {
      const payload = fixture();

      const reordered: NewsletterSourcePayload = {
        officialTeams:
          payload.officialTeams,

        weekData:
          payload.weekData,
      };

      assert.equal(
        newsletterSourceReference(payload),

        newsletterSourceReference(
          reordered
        )
      );
    }
  );

  await test(
    "Changed source cannot reuse previous fingerprint",
    () => {
      const payload = fixture();

      const reference =
        newsletterSourceReference(
          payload
        );

      payload.weekData.matchups[0]
        .home.players[0].projected = 35;

      assert.notEqual(
        newsletterSourceReference(payload),
        reference
      );

      assert.equal(
        assemble(
          payload,
          reference
        ),

        null
      );
    }
  );

  await test(
    "Manager names use canonical league identities",
    () => {
      const result = assemble();

      assert.ok(result);

      assert.equal(
        result.articleInput.historical.mode,
        "fictional"
      );

      const facts =
        result.articleInput.weeklyFacts as {
          rosters: {
            home: FantasyTeam;
            away: FantasyTeam;
          }[];
        };

      assert.equal(
        facts.rosters[0].home.manager,
        ACTIVE_MANAGERS[0].name
      );

      assert.equal(
        facts.rosters[0].away.manager,
        ACTIVE_MANAGERS[1].name
      );
    }
  );

  await test(
    "All tied GOAT and BUM awards are retained",
    () => {
      const result = assemble();

      assert.ok(result);

      const facts =
        result.articleInput.weeklyFacts as {
          goat: {
            manager: string;
            points: number;
          }[];

          bum: {
            manager: string;
            points: number;
          }[];

          chronologyVerified: boolean;
        };

      assert.equal(
        facts.goat.length,
        2
      );

      assert.equal(
        facts.bum.length,
        2
      );

      assert.ok(
        facts.goat.every(
          team => team.points === 120
        )
      );

      assert.ok(
        facts.bum.every(
          team => team.points === 80
        )
      );

      assert.equal(
        facts.chronologyVerified,
        false
      );
    }
  );

  await test(
    "Absent historical coverage is not invented",
    () => {
      const result = assemble();

      assert.ok(result);

      const historical =
        result.articleInput.historical;

      assert.equal(
        historical.sources
          .careerCoverageVerified,

        false
      );

      assert.equal(
        historical.sources
          .matchupCoverageVerified,

        false
      );

      assert.equal(
        historical.sources.games.length,
        0
      );
    }
  );

  await test(
    "Production source assembly remains blocked",
    () => {
      const payload = fixture();

      const result =
        buildNewsletterSourceInput({
          payload,

          sourceReference:
            newsletterSourceReference(
              payload
            ),

          evidence,

          mode: "production",

          // Even simulated permission
          // inputs cannot override the
          // actual server authorization.
          permissions: {
            personalRetrieval: true,
            historicalRetention: true,
            calculatedStatisticsRetention: true,
            aiProcessing: true,
            leaguePublication: true,
            automaticImport: true,
            newsletterDelivery: true,
            documentaryProduction: true,
            commercialUse: true,
          },

          editorialMemory: memory,
        });

      assert.equal(result, null);
    }
  );

  await test(
    "Independent factual review accepts a valid response",
    async () => {
      const input = assemble();

      assert.ok(input);

      const review =
        await reviewNewsletterFacts(
          sections,
          input.articleInput.weeklyFacts,

          async () => ({
            passed: true,
            issues: [],
          })
        );

      assert.equal(
        review.status,
        "passed"
      );
    }
  );

  await test(
    "Independent factual review rejects unsupported claims",
    async () => {
      const input = assemble();

      assert.ok(input);

      const review =
        await reviewNewsletterFacts(
          sections,
          input.articleInput.weeklyFacts,

          async () => ({
            passed: false,

            issues: [
              "Unsupported factual claim.",
            ],
          })
        );

      assert.equal(
        review.status,
        "rejected"
      );
    }
  );

  await test(
    "Malformed factual review response fails closed",
    async () => {
      const review =
        await reviewNewsletterFacts(
          sections,
          { fictional: true },

          async () => ({
            passed: "yes",
            issues: [],
          })
        );

      assert.equal(
        review.status,
        "failed"
      );
    }
  );

  await test(
    "Factual review provider failure cannot approve",
    async () => {
      const review =
        await reviewNewsletterFacts(
          sections,
          { fictional: true },

          async () => {
            throw new Error(
              "Simulated provider failure."
            );
          }
        );

      assert.equal(
        review.status,
        "failed"
      );
    }
  );

  await test(
    "Unchanged reviewed draft is recoverable",
    () => {
      assert.equal(
        matchesReviewedDraft(
          draft,
          structuredClone(draft),
          evidence
        ),

        true
      );
    }
  );

  await test(
    "Edited reviewed draft cannot reuse factual review",
    () => {
      const edited =
        structuredClone(draft);

      edited.sections[0].body +=
        " Additional unreviewed content.";

      assert.equal(
        matchesReviewedDraft(
          edited,
          draft,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Published draft cannot be re-registered as pending",
    () => {
      assert.equal(
        matchesReviewedDraft(
          {
            ...draft,
            status: "published",
          },

          draft,
          evidence
        ),

        false
      );
    }
  );

  await test(
    "Delivery registration requires completed factual review",
    () => {
      assert.equal(
        validNewsletterRegistration(
          registration,
          now
        ),

        true
      );

      assert.equal(
        validNewsletterRegistration(
          {
            ...registration,
            articleValidated: false,
          },
          now
        ),

        false
      );
    }
  );

  await test(
    "Earlier newsletter editions cannot be backfilled",
    () => {
      const eligibility =
        evaluateForwardOnlyNewsletter({
          requested: {
            year: evidence.year,
            week: 2,
          },

          activation: {
            year: evidence.year,
            week: evidence.week,
            activatedAt:
              now.toISOString(),
          },

          evidence,

          now,
        });

      assert.equal(
        eligibility.allowed,
        false
      );
    }
  );

  await test(
    "Live source loader performs no unauthorized reads",
    async () => {
      const result =
        await loadVerifiedNewsletterInput(
          blockedClient,
          evidence,
          now
        );

      assert.equal(
        result,
        null
      );

      assert.equal(
        databaseAttempts,
        0
      );
    }
  );

  await test(
    "Live generation pipeline cannot call providers",
    async () => {
      let dependencyCalls = 0;

      const result =
        await runNewsletterGenerationPipeline(
          blockedClient,

          {
            async loadVerifiedInput() {
              dependencyCalls++;

              throw new Error(
                "Unauthorized source load."
              );
            },

            async reviewArticle() {
              dependencyCalls++;

              throw new Error(
                "Unauthorized review."
              );
            },
          },

          now
        );

      assert.equal(
        result.status,
        "blocked"
      );

      assert.equal(
        result.registered,
        false
      );

      assert.equal(
        result.published,
        false
      );

      assert.equal(
        dependencyCalls,
        0
      );
    }
  );

  await test(
    "Live registration performs no unauthorized writes",
    async () => {
      const result =
        await registerVerifiedNewsletter(
          blockedClient,
          registration
        );

      assert.equal(
        result.status,
        "blocked"
      );

      assert.equal(
        result.registered,
        false
      );

      assert.equal(
        databaseAttempts,
        0
      );
    }
  );

  await test(
    "Rehearsal has no external requests",
    () => {
      assert.equal(
        externalFetches,
        0
      );

      assert.equal(
        databaseAttempts,
        0
      );
    }
  );

  console.log(
    JSON.stringify(
      {
        mode:
          "fictional-newsletter-integration",

        passed,
        failed,

        total:
          passed + failed,

        externalFetches,
        databaseAttempts,

        productionActivationPerformed: false,
        historicalBackfillEnabled: false,
        commissionerApprovalRequired: true,
      },

      null,
      2
    )
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    globalThis.fetch = originalFetch;
  });