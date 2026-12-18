import { strict as assert } from "node:assert";

import {
  createProductionRehearsal,
  REHEARSAL_YEAR,
  REHEARSAL_FIRST_NEWSLETTER,
} from "./fixtures/production-rehearsal";

import {
  calculateLifetimeRecords,
} from "../lib/lifetime-records";

import {
  calculateChampionshipHistory,
} from "../lib/championship-history";

import {
  buildSeasonProgression,
} from "../lib/season-progression";

import {
  evaluateForwardOnlyNewsletter,
  NEWSLETTER_FORWARD_ONLY_POLICY,
} from "../lib/newsletter-forward-only";

import {
  newsletterDeliveryWindow,
  selectScheduledNewsletter,
} from "../lib/newsletter-scheduled-selection";

import {
  getNewsletterDraftRevision,
  newsletterDraftRevisionMatches,
} from "../lib/newsletter-draft-revision";

import {
  newsletterDeliveryKey,
} from "../lib/newsletter-delivery-identity";

import {
  planCommissionerReminders,
} from "../lib/commissioner-reminder-coordinator";

import type {
  CommissionerApprovalTask,
} from "../lib/commissioner-approval-schedule";

import {
  prepareAnnualAwardReview,
  approveAnnualAwardReview,
} from "../lib/annual-award-review";

import {
  buildCompleteDocumentaryBrief,
} from "../lib/documentary-complete-brief";

import {
  createFictionalScript,
} from "../lib/documentary-test-data";

import {
  validateDocumentaryScript,
} from "../lib/documentary-script-validation";

import {
  prepareDocumentaryGeneration,
} from "../lib/documentary-script-generator";

import {
  meetsTradeThreshold,
  TRADE_RULES,
} from "../lib/trade-engine";

import {
  evaluateSeasonRollover,
} from "../lib/automatic-season-rollover";

import {
  verifyBltiSeasonSnapshot,
} from "../lib/blti-annual-season-policy";

import {
  runLeagueTests,
} from "../lib/league-test-runner";

const originalFetch = globalThis.fetch;

let unexpectedFetches = 0;

globalThis.fetch = async () => {
  unexpectedFetches++;

  throw new Error(
    "External fetch is prohibited during rehearsal."
  );
};

const results: {
  name: string;
  passed: boolean;
  error?: string;
}[] = [];

function test(
  name: string,
  action: () => void
) {
  try {
    action();

    results.push({
      name,
      passed: true,
    });

    console.log(`PASS: ${name}`);

  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : String(error);

    results.push({
      name,
      passed: false,
      error: message,
    });

    console.error(
      `FAIL: ${name}: ${message}`
    );
  }
}

try {

  const fixture =
    createProductionRehearsal();

  let eligibleNewsletters = 0;

  // -------------------------------------------------
  // FOUNDATION: SEASON COVERAGE
  // -------------------------------------------------

  test(
    "Ten managers and complete season schedule",
    () => {
      assert.equal(
        fixture.season.managerIds.length,
        10
      );

      assert.equal(
        fixture.season.games.length,
        77
      );

      assert.equal(
        fixture.progression.snapshots.length,
        14
      );

      assert.equal(
        fixture.season.games.filter(
          game => game.isPlayoffs
        ).length,
        7
      );
    }
  );

  test(
    "Every regular-season week reconciles",
    () => {
      fixture.progression.snapshots.forEach(
        (standings, index) => {
          const week = index + 1;

          assert.equal(
            standings.length,
            10
          );

          for (const row of standings) {
            assert.equal(
              row.wins +
                row.losses +
                row.ties,
              week
            );
          }

          assert.equal(
            standings.reduce(
              (sum, row) =>
                sum + row.pointsFor,
              0
            ),

            standings.reduce(
              (sum, row) =>
                sum + row.pointsAgainst,
              0
            )
          );
        }
      );
    }
  );

  test(
    "Incomplete matchup coverage is rejected",
    () => {
      assert.equal(
        buildSeasonProgression({
          ...fixture.season,

          games:
            fixture.season.games.slice(1),
        }).verified,

        false
      );
    }
  );

  // -------------------------------------------------
  // LIFETIME RECORDS AND CHAMPIONSHIPS
  // -------------------------------------------------

  test(
    "Career records agree with weekly standings",
    () => {
      const records =
        calculateLifetimeRecords(
          fixture.season.games
        );

      assert.equal(
        records.gamesAnalyzed,
        77
      );

      const standings =
        fixture.progression.snapshots[13];

      for (const row of standings) {
        const manager =
          records.managers.find(
            item =>
              item.managerId === row.managerId
          );

        assert.ok(manager);

        assert.equal(
          manager.regularSeason.games,
          14
        );

        assert.equal(
          manager.regularSeason.wins,
          row.wins
        );

        assert.equal(
          manager.regularSeason.pointsFor,
          row.pointsFor
        );
      }
    }
  );

  test(
    "Championship and Rafters agree",
    () => {
      const history =
        calculateChampionshipHistory([
          fixture.finalSeason,
        ]);

      assert.equal(
        history.totalChampionships,
        1
      );

      assert.equal(
        history.championships[0].managerId,
        fixture.champion
      );

      assert.equal(
        history.rafters[0].managerId,
        fixture.champion
      );
    }
  );

  test(
    "Unfinished season cannot award a title",
    () => {
      const history =
        calculateChampionshipHistory([
          {
            ...fixture.finalSeason,
            finished: false,
          },
        ]);

      assert.equal(
        history.totalChampionships,
        0
      );
    }
  );

  // -------------------------------------------------
  // WEDNESDAY NEWSLETTERS
  // -------------------------------------------------

  test(
    "Fourteen Wednesdays respect activation cutoff",
    () => {
      for (
        const edition of fixture.weeklyEditions
      ) {
        const decision =
          evaluateForwardOnlyNewsletter({
            requested: edition.evidence,
            activation: fixture.activation,
            evidence: edition.evidence,
            now: edition.now,
          });

        const expected =
          edition.week >=
          REHEARSAL_FIRST_NEWSLETTER;

        assert.equal(
          decision.allowed,
          expected
        );

        if (decision.allowed) {
          eligibleNewsletters++;
        }

        assert.equal(
          newsletterDeliveryWindow(
            edition.now
          ),
          true
        );
      }

      assert.equal(
        eligibleNewsletters,
        12
      );
    }
  );

  const edition =
    fixture.weeklyEditions[2];

  test(
    "Unverified or unfinished scoring is blocked",
    () => {
      for (const evidence of [
        {
          ...edition.evidence,
          sourceVerified: false,
        },

        {
          ...edition.evidence,
          scoringFinal: false,
        },

        {
          ...edition.evidence,
          seasonActive: false,
        },
      ]) {
        assert.equal(
          evaluateForwardOnlyNewsletter({
            requested: evidence,
            activation: fixture.activation,
            evidence,
            now: edition.now,
          }).allowed,

          false
        );
      }
    }
  );

  test(
    "Missed editions never receive backfill",
    () => {
      const nextDay = new Date(
        edition.now.getTime() +
          24 * 60 * 60 * 1000
      );

      assert.equal(
        evaluateForwardOnlyNewsletter({
          requested: edition.evidence,
          activation: fixture.activation,
          evidence: edition.evidence,
          now: nextDay,
        }).allowed,

        false
      );

      assert.equal(
        NEWSLETTER_FORWARD_ONLY_POLICY
          .historicalBackfillEnabled,

        false
      );

      assert.equal(
        NEWSLETTER_FORWARD_ONLY_POLICY
          .missedEditionBackfillEnabled,

        false
      );
    }
  );

  const draft = {
    id: "fictional-week-3",

    updated_at:
      edition.now.toISOString(),

    status: "draft",

    sections: [
      {
        title: "Fictional weekly recap",
        content: "Rehearsal only.",
      },
    ],

    history: [],
  };

  const revision =
    getNewsletterDraftRevision(draft);

  const identity = {
    year: REHEARSAL_YEAR,
    week: edition.week,
    draftId: draft.id,
    revision,
  };

  const candidate = {
    identity,

    deliveryDate:
      edition.evidence.scheduledEditionDate,

    sourceVerified: true,
    scoringFinal: true,
    articleValidated: true,
    deliveryStatus: "pending",
  };

  const eligibility = {
    activation: fixture.activation,
    evidence: edition.evidence,
  };

  test(
    "Verified edition is selected exactly once",
    () => {
      assert.equal(
        selectScheduledNewsletter(
          [candidate],
          edition.now,
          eligibility
        ).status,

        "ready"
      );

      assert.equal(
        selectScheduledNewsletter(
          [candidate, candidate],
          edition.now,
          eligibility
        ).status,

        "ambiguous"
      );

      assert.equal(
        selectScheduledNewsletter(
          [
            {
              ...candidate,
              articleValidated: false,
            },
          ],
          edition.now,
          eligibility
        ).status,

        "ineligible"
      );
    }
  );

  test(
    "Edited draft invalidates stale approval revision",
    () => {
      const edited = {
        ...draft,

        sections: [
          {
            title: "Revised fictional recap",
            content: "Updated rehearsal content.",
          },
        ],
      };

      assert.equal(
        newsletterDraftRevisionMatches(
          revision,
          draft
        ),

        true
      );

      assert.equal(
        newsletterDraftRevisionMatches(
          revision,
          edited
        ),

        false
      );

      assert.notEqual(
        newsletterDeliveryKey(identity),

        newsletterDeliveryKey({
          ...identity,

          revision:
            getNewsletterDraftRevision(edited),
        })
      );

      assert.equal(
        newsletterDeliveryKey(identity),

        newsletterDeliveryKey({
          ...identity,
        })
      );
    }
  );

  // -------------------------------------------------
  // COMMISSIONER NOTIFICATIONS
  // -------------------------------------------------

  const task: CommissionerApprovalTask = {
    category: "newsletter",
    season: REHEARSAL_YEAR,
    week: edition.week,
    revision,
    readyAt: edition.now.toISOString(),
    status: "pending",
    verified: true,
    initialNotificationAt: null,
    reminderNotificationAt: null,
  };

  const currentNewsletter = {
    season: REHEARSAL_YEAR,
    week: edition.week,
  };

  test(
    "Current newsletter requests commissioner approval",
    () => {
      const plan =
        planCommissionerReminders({
          tasks: [task],
          currentNewsletter,
          now: edition.now,
        });

      assert.equal(
        plan.notifications.length,
        1
      );

      assert.equal(
        plan.notifications[0].kind,
        "initial"
      );

      assert.equal(
        plan.emailsSent,
        0
      );

      assert.equal(
        plan.automaticApprovals,
        0
      );
    }
  );

  test(
    "Old editions and approved drafts do not notify",
    () => {
      const plan =
        planCommissionerReminders({
          tasks: [
            {
              ...task,
              week: 1,
            },
            {
              ...task,
              status: "approved",
            },
          ],
          currentNewsletter,
          now: edition.now,
        });

      assert.equal(
        plan.notifications.length,
        0
      );
    }
  );

  test(
    "Thursday reminder is limited to one per revision",
    () => {
      const thursday = new Date(
        edition.now.getTime() +
          24 * 60 * 60 * 1000
      );

      const notified = {
        ...task,

        initialNotificationAt:
          edition.now.toISOString(),
      };

      const first =
        planCommissionerReminders({
          tasks: [notified],
          currentNewsletter,
          now: thursday,
        });

      assert.equal(
        first.notifications.length,
        1
      );

      assert.equal(
        first.notifications[0].kind,
        "reminder"
      );

      const repeated =
        planCommissionerReminders({
          tasks: [
            {
              ...notified,

              reminderNotificationAt:
                thursday.toISOString(),
            },
          ],

          currentNewsletter,
          now: thursday,
        });

      assert.equal(
        repeated.notifications.length,
        0
      );
    }
  );

  // -------------------------------------------------
  // ANNUAL AWARDS
  // -------------------------------------------------

  const awardInput = {
    season: REHEARSAL_YEAR,
    games: fixture.season.games,
    finalSeason: fixture.finalSeason,
    historicalCoverageVerified: true,
    regularSeasonEndWeek: 14,
    startWeek: 1,
  };

  test(
    "All annual awards are prepared for review",
    () => {
      const review =
        prepareAnnualAwardReview(
          awardInput
        );

      assert.equal(
        review.status,
        "awaiting-review",
        review.issues.join("; ")
      );

      assert.equal(
        review.awards.length,
        14
      );

      assert.equal(
        review.awards.filter(
          award =>
            award.status === "calculated"
        ).length,

        7
      );

      assert.equal(
        review.awards.filter(
          award =>
            award.status === "awaiting-review"
        ).length,

        7
      );

      const goat = review.awards.find(
        award => award.id === "goat-of-year"
      );

      assert.ok(goat);

      assert.ok(
        goat.recipients.some(
          recipient =>
            recipient.managerId ===
              fixture.champion &&
            recipient.value === 14
        )
      );

      assert.equal(
        review.publicationEnabled,
        false
      );
    }
  );

  test(
    "Annual awards require authorized complete approval",
    () => {
      const review =
        prepareAnnualAwardReview(
          awardInput
        );

      const selections =
        review.awards
          .filter(
            award => award.method === "review"
          )
          .map(award => ({
            awardId: award.id,

            recipients: [
              {
                managerId: fixture.champion,

                managerName:
                  "Fictional Manager",

                teamName:
                  "Fictional Test Team",

                evidence:
                  "Simulated review selection.",
              },
            ],

            explanation:
              "Fictional rehearsal approval.",
          }));

      const request = {
        season: REHEARSAL_YEAR,
        revision: review.revision,
        commissionerId: "fictional-commissioner",
        commissionerAuthorized: true,
        selections,
      };

      assert.equal(
        approveAnnualAwardReview(
          review,
          {
            ...request,
            commissionerAuthorized: false,
          }
        ).status,

        "awaiting-review"
      );

      assert.equal(
        approveAnnualAwardReview(
          review,
          {
            ...request,
            revision: review.revision + 1,
          }
        ).status,

        "awaiting-review"
      );

      assert.equal(
        approveAnnualAwardReview(
          review,
          {
            ...request,
            selections: selections.slice(1),
          }
        ).status,

        "awaiting-review"
      );

      const approved =
        approveAnnualAwardReview(
          review,
          request,
          new Date("2021-01-06T16:00:00Z")
        );

      assert.equal(
        approved.status,
        "approved",
        approved.issues.join("; ")
      );

      assert.equal(
        approved.publicationEnabled,
        false
      );
    }
  );

  // -------------------------------------------------
  // SEASON DOCUMENTARY
  // -------------------------------------------------

  test(
    "Season documentary has a valid two-minute timeline",
    () => {
      const result =
        buildCompleteDocumentaryBrief(
          fixture.documentaryInput
        );

      assert.ok(
        result.verified && result.brief,
        result.issues.join("; ")
      );

      const brief = result.brief;

      const script =
        createFictionalScript(
          brief.season,
          brief.centralStory.id,
          brief.championship.id
        );

      const validation =
        validateDocumentaryScript(
          script,
          brief
        );

      assert.ok(
        validation.verified &&
          validation.review,

        validation.issues.join("; ")
      );

      assert.equal(
        validation.review.totalSeconds,
        120
      );

      assert.equal(
        validation.review.totalFrames,
        3600
      );
    }
  );

  test(
    "Documentary preparation cannot submit externally",
    () => {
      const result =
        prepareDocumentaryGeneration(
          fixture.documentaryInput
        );

      assert.ok(
        result.verified && result.request
      );

      assert.equal(
        result.request.externalSubmissionEnabled,
        false
      );

      assert.equal(result.aiRequests, 0);
      assert.equal(result.yahooRequests, 0);
    }
  );

  // -------------------------------------------------
  // BLTI AND TRADE RULES
  // -------------------------------------------------

  test(
    "Trade threshold preserves league rules",
    () => {
      assert.equal(
        meetsTradeThreshold(25),
        true
      );

      assert.equal(
        meetsTradeThreshold(25.1),
        false
      );

      assert.equal(
        TRADE_RULES.maximumGap,
        25
      );

      assert.equal(
        TRADE_RULES.passingTouchdownPoints,
        6
      );

      assert.equal(
        TRADE_RULES.officialRulingsEnabled,
        false
      );
    }
  );

  test(
    "Next year's BLTI rejects previous season grades",
    () => {
      const now =
        fixture.rolloverTime;

      const rejected =
        verifyBltiSeasonSnapshot(
          {
            season: REHEARSAL_YEAR,
            calculatedAt: now.toISOString(),
            throughWeek: 17,
          },
          now
        );

      const accepted =
        verifyBltiSeasonSnapshot(
          {
            season: REHEARSAL_YEAR + 1,
            calculatedAt: now.toISOString(),
            throughWeek: 0,
          },
          now
        );

      assert.equal(rejected.valid, false);
      assert.equal(accepted.valid, true);

      assert.equal(
        accepted.previousSeasonGradeCarryover,
        false
      );
    }
  );

  // -------------------------------------------------
  // AUTOMATIC SEASON ROLLOVER
  // -------------------------------------------------

  test(
    "Verified next season preserves lifetime history",
    () => {
      const rollover =
        evaluateSeasonRollover(
          fixture.rollover
        );

      assert.equal(
        rollover.status,
        "ready"
      );

      assert.equal(
        rollover.candidate?.season,
        REHEARSAL_YEAR + 1
      );

      assert.equal(
        rollover.preserveHistoricalRecords,
        true
      );

      assert.equal(
        rollover.resetLifetimeStatistics,
        false
      );
    }
  );

  test(
    "Unauthorized rollover remains blocked",
    () => {
      for (const input of [
        {
          ...fixture.rollover,
          sourceAuthorized: false,
        },
        {
          ...fixture.rollover,
          retentionAuthorized: false,
        },
        {
          ...fixture.rollover,
          executionEnabled: false,
        },
      ]) {
        assert.equal(
          evaluateSeasonRollover(input).status,
          "blocked"
        );
      }
    }
  );

  test(
    "Unverified archive prevents rollover",
    () => {
      const input = {
        ...fixture.rollover,

        registeredSeasons:
          fixture.rollover.registeredSeasons.map(
            season => ({
              ...season,
              archiveVerified: false,
            })
          ),
      };

      assert.equal(
        evaluateSeasonRollover(input).status,
        "waiting"
      );
    }
  );

  // -------------------------------------------------
  // EXISTING LEAGUE REGRESSION SUITES
  // -------------------------------------------------

  test(
    "All existing league regression suites pass",
    () => {
      const regression =
        runLeagueTests();

      const failed =
        regression.suites.filter(
          suite => !suite.ok
        );

      assert.equal(
        regression.ok,
        true,
        JSON.stringify(failed)
      );

      assert.equal(
        regression.summary.failedTests,
        0
      );

      assert.equal(
        regression.summary.unexecutedTests,
        0
      );

      assert.equal(regression.yahooRequests, 0);
      assert.equal(regression.aiRequests, 0);
      assert.equal(regression.emailsSent, 0);
      assert.equal(regression.liveProcessing, false);

      console.log(
        "Existing regression tests passed:",
        regression.summary.passedTests
      );
    }
  );

  test(
    "No external fetch attempted during rehearsal",
    () => {
      assert.equal(
        unexpectedFetches,
        0
      );
    }
  );

  const report = {
    mode: "fictional-production-rehearsal",

    ok: results.every(
      result => result.passed
    ),

    total: results.length,

    passed: results.filter(
      result => result.passed
    ).length,

    failed: results.filter(
      result => !result.passed
    ).length,

    fictionalSeason: REHEARSAL_YEAR,
    fictionalManagers: 10,
    fictionalMatchups: 77,

    eligibleNewsletterWeeks:
      eligibleNewsletters,

    unexpectedFetches,

    productionActivationPerformed: false,

    historicalBackfillEnabled:
      NEWSLETTER_FORWARD_ONLY_POLICY
        .historicalBackfillEnabled,

    results,
  };

  console.log(
    JSON.stringify(report, null, 2)
  );

  if (!report.ok) {
    process.exitCode = 1;
  }

} finally {
  globalThis.fetch = originalFetch;
}