
import {
  analyzeTradeIntelligence,
  type TeamContext,
} from "./trade-roster-intelligence";

import {
  createTradeEngine,
  type Player,
} from "./trade-engine";

import {
  DEMO_PLAYERS,
  DEMO_ROSTER_A,
  DEMO_ROSTER_B,
  DEMO_TRADE,
} from "./trade-demo-data";

type TestResult = {
  name: string;
  passed: boolean;
  error?: string;
};

function assert(
  condition: boolean,
  message: string
) {
  if (!condition) {
    throw new Error(message);
  }
}

function equal(
  actual: unknown,
  expected: unknown
) {
  assert(
    actual === expected,
    `Expected ${String(expected)}, ` +
    `received ${String(actual)}.`
  );
}

function fixture(
  id: string,
  value: number,
  projection: number,
  pos: Player["pos"] = "RB"
): Player {
  return {
    id,
    name: `Fictional ${id}`,
    team: "TEST",
    pos,
    value,
    projection,
  };
}

const losingTeam: TeamContext = {
  wins: 2,
  losses: 8,
  ties: 0,
  playoffEliminated: false,
};

const winningTeam: TeamContext = {
  wins: 8,
  losses: 2,
  ties: 0,
  playoffEliminated: false,
};

function imbalance(
  contextA?: TeamContext,
  contextB?: TeamContext
) {
  return analyzeTradeIntelligence(
    [
      fixture("a", 60, 20),
      fixture("b", 43, 14),
    ],
    ["a"],
    ["b"],
    {
      a: ["a"],
      b: ["b"],
    },
    contextA,
    contextB
  );
}

export function runTradeIntelligenceTests() {
  const results: TestResult[] = [];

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

    } catch (error) {
      results.push({
        name,
        passed: false,

        error:
          error instanceof Error
            ? error.message
            : "Unexpected error.",
      });
    }
  }

  // 1
  test(
    "Numerical scoring remains unchanged",
    () => {
      const engine =
        createTradeEngine(DEMO_PLAYERS);

      const expected =
        engine.evaluate(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          DEMO_TRADE
        );

      const actual =
        analyzeTradeIntelligence(
          DEMO_PLAYERS,
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          DEMO_TRADE
        );

      equal(
        actual.assessment.gap,
        expected.gap
      );

      equal(
        actual.assessment.allowed,
        expected.allowed
      );
    }
  );

  // 2
  test(
    "Unknown standings remain unknown",
    () => {
      const result = imbalance();

      equal(
        result.teamA.teamContextAvailable,
        false
      );

      equal(
        result.teamA.winPercentage,
        null
      );

      equal(
        result.teamA.playoffEliminated,
        null
      );
    }
  );

  // 3
  test(
    "Struggling team receives heightened review",
    () => {
      const result =
        imbalance(
          losingTeam,
          winningTeam
        );

      equal(
        result.teamA.heightenedReview,
        true
      );

      equal(
        result.teamB.heightenedReview,
        false
      );
    }
  );

  // 4
  test(
    "Risk review does not override threshold",
    () => {
      const result =
        imbalance(losingTeam);

      equal(
        result.assessment.allowed,
        true
      );

      equal(
        result.numericalDecision,
        "ALLOW"
      );

      equal(
        result.recommendation,
        "COMMISSIONER REVIEW"
      );

      equal(
        result.riskOverridesNumericalRule,
        false
      );
    }
  );

  // 5
  test(
    "Eliminated team receives heightened review",
    () => {
      const result =
        imbalance({
          ...winningTeam,
          playoffEliminated: true,
        });

      equal(
        result.teamA.heightenedReview,
        true
      );
    }
  );

  // 6
  test(
    "Winning team is not labeled vulnerable",
    () => {
      const result =
        imbalance(winningTeam);

      equal(
        result.teamA.heightenedReview,
        false
      );

      equal(
        result.teamA.substantialLoss,
        true
      );

      equal(
        result.heightenedReview,
        true
      );
    }
  );

  // 7
  test(
    "Ties count as half a win",
    () => {
      const result =
        imbalance({
          wins: 3,
          losses: 5,
          ties: 2,
          playoffEliminated: false,
        });

      equal(
        result.teamA.winPercentage,
        0.4
      );
    }
  );

  // 8
  test(
    "Zero completed games has no win percentage",
    () => {
      const result =
        imbalance({
          wins: 0,
          losses: 0,
          ties: 0,
          playoffEliminated: false,
        });

      equal(
        result.teamA.winPercentage,
        null
      );
    }
  );

  // 9
  test(
    "Invalid standings are rejected",
    () => {
      let rejected = false;

      try {
        imbalance({
          wins: -1,
          losses: 5,
          ties: 0,
          playoffEliminated: false,
        });

      } catch {
        rejected = true;
      }

      assert(
        rejected,
        "Invalid standings were accepted."
      );
    }
  );

  // 10
  test(
    "Positional depth changes are tracked",
    () => {
      const result =
        analyzeTradeIntelligence(
          [
            fixture("a", 40, 10, "RB"),
            fixture("b", 40, 10, "WR"),
          ],
          ["a"],
          ["b"],
          {
            a: ["a"],
            b: ["b"],
          }
        );

      assert(
        result.teamA.improvedPositions
          .includes("WR"),

        "WR improvement missing."
      );

      assert(
        result.teamA.weakenedPositions
          .includes("RB"),

        "RB weakness missing."
      );
    }
  );

  // 11
  test(
    "Starting coverage loss requires review",
    () => {
      const result =
        analyzeTradeIntelligence(
          [
            fixture("a", 40, 10, "RB"),
            fixture("b", 40, 10, "WR"),
            fixture("c", 30, 8, "RB"),
          ],
          ["a", "b"],
          ["c"],
          {
            a: ["a", "b"],
            b: ["c"],
          }
        );

      equal(
        result.teamA.coverageLost,
        true
      );

      equal(
        result.heightenedReview,
        true
      );
    }
  );

  // 12
  test(
    "Adjusted value changes are symmetric",
    () => {
      const result = imbalance();

      equal(
        result.teamA.valueChange,
        -result.teamB.valueChange
      );
    }
  );

  // 13
  test(
    "Both teams can improve starting lineups",
    () => {
      const players = [
        fixture("a1", 50, 20, "RB"),
        fixture("a2", 45, 19, "RB"),
        fixture("a3", 40, 18, "RB"),
        fixture("a4", 35, 17, "RB"),
        fixture("b1", 50, 20, "WR"),
        fixture("b2", 45, 19, "WR"),
        fixture("b3", 40, 18, "WR"),
        fixture("b4", 35, 17, "WR"),
      ];

      const result =
        analyzeTradeIntelligence(
          players,
          ["a1", "a2", "a3", "a4"],
          ["b1", "b2", "b3", "b4"],
          {
            a: ["a4"],
            b: ["b4"],
          }
        );

      equal(
        result.mutualLineupBenefit,
        true
      );

      equal(
        result.recommendation,
        "STRONG MUTUAL FIT"
      );
    }
  );

  // 14
  test(
    "Rejected trades require rebalancing",
    () => {
      const result =
        analyzeTradeIntelligence(
          [
            fixture("a", 90, 20),
            fixture("b", 20, 10),
          ],
          ["a"],
          ["b"],
          {
            a: ["a"],
            b: ["b"],
          }
        );

      equal(
        result.numericalDecision,
        "VETO"
      );

      equal(
        result.recommendation,
        "REBALANCE"
      );
    }
  );

  // 15
  test(
    "Official rulings remain disabled",
    () => {
      const result = imbalance();

      equal(result.fictional, true);

      equal(
        result.officialRulingsEnabled,
        false
      );

      equal(
        result.commissionerReviewRequired,
        true
      );

      equal(
        result.thresholdUnchanged,
        true
      );
    }
  );

  const passed =
    results.filter(
      result => result.passed
    ).length;

  const failed =
    results.length - passed;

  return {
    ok:
      results.length === 15 &&
      failed === 0,

    total: results.length,

    passed,

    failed,

    results,

    fictional: true,

    yahooRequests: 0,

    aiRequests: 0,

    databaseWrites: 0,

    officialRulingsEnabled: false,
  };
}
