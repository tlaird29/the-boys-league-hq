
import {
  createTradeEngine,
  calculatePackageValue,
  meetsTradeThreshold,
  roundTradeValue,
  TRADE_RULES,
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

function throws(
  action: () => unknown
) {
  let rejected = false;

  try {
    action();
  } catch {
    rejected = true;
  }

  assert(
    rejected,
    "Expected invalid input to be rejected."
  );
}

function fixture(
  id: string,
  value: number,
  projection = 10
): Player {
  return {
    id,
    name: `Fictional ${id}`,
    pos: "RB",
    team: "TEST",
    value,
    projection,
  };
}

export function runTradeEngineTests() {
  const results: TestResult[] = [];

  const engine =
    createTradeEngine(DEMO_PLAYERS);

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
    "Exactly 25 points is allowed",
    () => {
      equal(
        meetsTradeThreshold(25),
        true
      );
    }
  );

  // 2
  test(
    "25.01 points is vetoed",
    () => {
      equal(
        meetsTradeThreshold(25.01),
        false
      );
    }
  );

  // 3
  test(
    "24.99 points is allowed",
    () => {
      equal(
        meetsTradeThreshold(24.99),
        true
      );
    }
  );

  // 4
  test(
    "Zero separation is allowed",
    () => {
      equal(
        meetsTradeThreshold(0),
        true
      );
    }
  );

  // 5
  test(
    "Invalid separation values are rejected",
    () => {
      equal(
        meetsTradeThreshold(-1),
        false
      );

      equal(
        meetsTradeThreshold(NaN),
        false
      );

      equal(
        meetsTradeThreshold(Infinity),
        false
      );
    }
  );

  // 6
  test(
    "Decision uses two-decimal rounding",
    () => {
      equal(
        roundTradeValue(25.004),
        25
      );

      equal(
        roundTradeValue(25.006),
        25.01
      );

      equal(
        meetsTradeThreshold(25.004),
        true
      );

      equal(
        meetsTradeThreshold(25.006),
        false
      );
    }
  );

  // 7
  test(
    "One-for-one packages receive no discount",
    () => {
      const result =
        calculatePackageValue(
          [80],
          1
        );

      equal(result.raw, 80);
      equal(result.adjusted, 80);
      equal(result.discount, 0);
    }
  );

  // 8
  test(
    "Two-for-one discounts only surplus player",
    () => {
      const result =
        calculatePackageValue(
          [75.1, 49.5],
          1
        );

      equal(result.raw, 124.6);
      equal(result.discount, 9.9);
      equal(result.adjusted, 114.7);
    }
  );

  // 9
  test(
    "Three-for-two discounts only third player",
    () => {
      const result =
        calculatePackageValue(
          [80, 60, 40],
          2
        );

      equal(result.raw, 180);
      equal(result.discount, 8);
      equal(result.adjusted, 172);
    }
  );

  // 10
  test(
    "Three-for-one discounts two surplus players",
    () => {
      const result =
        calculatePackageValue(
          [80, 60, 40],
          1
        );

      equal(result.raw, 180);
      equal(result.discount, 20);
      equal(result.adjusted, 160);
    }
  );

  // 11
  test(
    "Equal-sized packages receive no discount",
    () => {
      const result =
        calculatePackageValue(
          [80, 60, 40],
          3
        );

      equal(result.discount, 0);
      equal(result.adjusted, 180);
    }
  );

  // 12
  test(
    "Package order does not affect value",
    () => {
      const first =
        calculatePackageValue(
          [80, 60, 40],
          1
        );

      const second =
        calculatePackageValue(
          [40, 80, 60],
          1
        );

      equal(
        first.adjusted,
        second.adjusted
      );

      equal(
        first.discount,
        second.discount
      );
    }
  );

  // 13
  test(
    "Invalid package values are rejected",
    () => {
      throws(() =>
        calculatePackageValue(
          [],
          1
        )
      );

      throws(() =>
        calculatePackageValue(
          [-10],
          1
        )
      );

      throws(() =>
        calculatePackageValue(
          [NaN],
          1
        )
      );

      throws(() =>
        calculatePackageValue(
          [50],
          0
        )
      );
    }
  );

  // 14
  test(
    "Duplicate player identities are rejected",
    () => {
      throws(() =>
        createTradeEngine([
          fixture("a", 50),
          fixture("a", 60),
        ])
      );
    }
  );

  // 15
  test(
    "Unknown player cannot be evaluated",
    () => {
      equal(
        engine.validTrade(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          {
            a: ["unknown-player"],
            b: ["lamb"],
          }
        ),
        false
      );

      throws(() =>
        engine.sum([
          "unknown-player",
        ])
      );
    }
  );

  // 16
  test(
    "Duplicate player in trade is rejected",
    () => {
      equal(
        engine.validTrade(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          {
            a: ["gibbs", "gibbs"],
            b: ["lamb"],
          }
        ),
        false
      );
    }
  );

  // 17
  test(
    "Overlapping roster ownership is rejected",
    () => {
      equal(
        engine.validTrade(
          DEMO_ROSTER_A,
          [
            ...DEMO_ROSTER_B,
            "gibbs",
          ],
          DEMO_TRADE
        ),
        false
      );
    }
  );

  // 18
  test(
    "Player must belong to sending team",
    () => {
      equal(
        engine.validTrade(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          {
            a: ["lamb"],
            b: ["gibbs"],
          }
        ),
        false
      );
    }
  );

  // 19
  test(
    "Empty and oversized offers are rejected",
    () => {
      equal(
        engine.validTrade(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          {
            a: [],
            b: ["lamb"],
          }
        ),
        false
      );

      equal(
        engine.validTrade(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          {
            a:
              DEMO_ROSTER_A.slice(0, 4),

            b: ["lamb"],
          }
        ),
        false
      );
    }
  );

  // 20
  test(
    "Trade transfers ownership without mutation",
    () => {
      const beforeA =
        JSON.stringify(DEMO_ROSTER_A);

      const beforeB =
        JSON.stringify(DEMO_ROSTER_B);

      const result =
        engine.applyTrade(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          DEMO_TRADE
        );

      equal(
        result.afterA.includes("gibbs"),
        false
      );

      equal(
        result.afterA.includes("lamb"),
        true
      );

      equal(
        result.afterA.includes("bowers"),
        true
      );

      equal(
        result.afterB.includes("gibbs"),
        true
      );

      equal(
        result.afterB.includes("lamb"),
        false
      );

      equal(
        result.afterB.includes("bowers"),
        false
      );

      equal(
        result.afterA.length +
        result.afterB.length,

        DEMO_ROSTER_A.length +
        DEMO_ROSTER_B.length
      );

      equal(
        JSON.stringify(DEMO_ROSTER_A),
        beforeA
      );

      equal(
        JSON.stringify(DEMO_ROSTER_B),
        beforeB
      );
    }
  );

  // 21
  test(
    "Reversing teams preserves separation",
    () => {
      const first =
        engine.evaluate(
          DEMO_ROSTER_A,
          DEMO_ROSTER_B,
          DEMO_TRADE
        );

      const reversed =
        engine.evaluate(
          DEMO_ROSTER_B,
          DEMO_ROSTER_A,
          {
            a: DEMO_TRADE.b,
            b: DEMO_TRADE.a,
          }
        );

      equal(
        first.gap,
        reversed.gap
      );

      equal(
        first.allowed,
        reversed.allowed
      );

      equal(
        first.signedGap,
        -reversed.signedGap
      );
    }
  );

  // 22
  test(
    "Lineup correction is capped at eight",
    () => {
      const model =
        createTradeEngine([
          fixture("a", 60, 40),
          fixture("b", 40, 1),
        ]);

      const result =
        model.evaluate(
          ["a"],
          ["b"],
          {
            a: ["a"],
            b: ["b"],
          }
        );

      equal(
        result.lineupCorrection,
        -8
      );

      equal(
        result.gap,
        28
      );

      equal(
        result.allowed,
        false
      );
    }
  );

  // 23
  test(
    "Lineup improvement can reduce imbalance",
    () => {
      const model =
        createTradeEngine([
          fixture("a", 60, 10),
          fixture("b", 40, 20),
        ]);

      const result =
        model.evaluate(
          ["a"],
          ["b"],
          {
            a: ["a"],
            b: ["b"],
          }
        );

      equal(
        result.lineupA,
        10
      );

      equal(
        result.lineupB,
        -10
      );

      equal(
        result.lineupCorrection,
        8
      );

      equal(
        result.gap,
        12
      );
    }
  );

  // 24
  test(
    "Lineup coverage loss creates risk flag",
    () => {
      const model =
        createTradeEngine([
          fixture("a", 50, 15),
          fixture("b", 30, 10),

          {
            ...fixture("c", 40, 12),
            pos: "WR",
          },
        ]);

      const result =
        model.evaluate(
          ["a", "c"],
          ["b"],
          {
            a: ["a", "c"],
            b: ["b"],
          }
        );

      assert(
        result.riskFlags.some(
          flag =>
            flag.includes(
              "Team A loses starting-lineup coverage"
            )
        ),

        "Expected lineup coverage warning."
      );
    }
  );

  // 25
  test(
    "Official rulings remain disabled",
    () => {
      equal(
        TRADE_RULES.maximumGap,
        25
      );

      equal(
        TRADE_RULES.passingTouchdownPoints,
        6
      );

      equal(
        TRADE_RULES.format,
        "redraft"
      );

      equal(
        TRADE_RULES.officialRulingsEnabled,
        false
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
      results.length === 25 &&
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
