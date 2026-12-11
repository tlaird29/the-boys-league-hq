import assert from "node:assert/strict";

import {
  calculateBltiPackageValue,
  BLTI_FINAL_TRADE_POLICY,
} from "../lib/blti-unified-trade-engine";

function evaluate(
  a: number[],
  b: number[]
) {
  const packageA =
    calculateBltiPackageValue(a, b.length);

  const packageB =
    calculateBltiPackageValue(b, a.length);

  const gap = Math.round(
    Math.abs(
      packageA.adjusted -
      packageB.adjusted
    ) * 10
  ) / 10;

  return {
    packageA,
    packageB,
    gap,
    passes:
      gap <=
      BLTI_FINAL_TRADE_POLICY.maximumTradeGap,
  };
}

assert.equal(
  BLTI_FINAL_TRADE_POLICY.maximumTradeGap,
  25
);

assert.equal(
  BLTI_FINAL_TRADE_POLICY
    .waiverAdditionValuesEnabled,
  false
);

assert.equal(
  BLTI_FINAL_TRADE_POLICY
    .surplusPlayerDiscount,
  0.20
);

// Balanced one-for-one.
assert.equal(
  evaluate([80], [80]).gap,
  0
);

// Exact threshold passes.
assert.equal(
  evaluate([80], [55]).passes,
  true
);

// Above threshold fails.
assert.equal(
  evaluate([80], [54.9]).passes,
  false
);

// Elite RB for WR2-tier and elite TE.
// Illustrative grades, not live player values.
const eliteTrade = evaluate(
  [95],
  [65, 60]
);

assert.equal(eliteTrade.packageA.adjusted, 95);
assert.equal(eliteTrade.packageB.adjusted, 113);
assert.equal(eliteTrade.gap, 18);
assert.equal(eliteTrade.passes, true);

// Excessive elite-player package.
const excessiveTrade = evaluate(
  [95],
  [85, 80]
);

assert.equal(excessiveTrade.gap, 54);
assert.equal(excessiveTrade.passes, false);

// Low-value players cannot artificially
// transform an unfair package.
const padding = evaluate(
  [95],
  [20, 5, 3]
);

assert.equal(padding.passes, false);

// Equal package sizes receive no discount.
const equalSize = evaluate(
  [70, 30],
  [60, 40]
);

assert.equal(equalSize.packageA.discount, 0);
assert.equal(equalSize.packageB.discount, 0);
assert.equal(equalSize.gap, 0);

// Three-for-one discounts the two
// lower-valued surplus players.
const threeForOne =
  calculateBltiPackageValue(
    [20, 80, 40],
    1
  );

assert.equal(threeForOne.raw, 140);
assert.equal(threeForOne.discount, 12);
assert.equal(threeForOne.adjusted, 128);

// Package order must not change value.
assert.deepEqual(
  calculateBltiPackageValue(
    [80, 40, 20],
    1
  ),
  threeForOne
);

// Trade direction must not change gap.
assert.equal(
  evaluate([95], [65, 60]).gap,
  evaluate([65, 60], [95]).gap
);

// Invalid packages rejected.
assert.throws(
  () => calculateBltiPackageValue([], 1)
);

assert.throws(
  () =>
    calculateBltiPackageValue(
      [10, 20, 30, 40],
      1
    )
);

assert.throws(
  () => calculateBltiPackageValue([-1], 1)
);

assert.throws(
  () => calculateBltiPackageValue([NaN], 1)
);

console.log(
  "BLTI final trade accuracy tests passed."
);

console.table([
  {
    scenario: "Elite RB package",
    gap: eliteTrade.gap,
    passes: eliteTrade.passes,
  },
  {
    scenario: "Excessive elite package",
    gap: excessiveTrade.gap,
    passes: excessiveTrade.passes,
  },
  {
    scenario: "Low-value padding",
    gap: padding.gap,
    passes: padding.passes,
  },
]);
