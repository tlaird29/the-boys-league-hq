import assert from "node:assert/strict";

import {
  calculatePositionalDominance,
  getReplacementScarcityMultiplier,
  BLTI_POSITIONAL_BASE_WEIGHTS,
  BLTI_POSITIONAL_GRADE_CAPS,
  DEFAULT_POSITIONAL_SETTINGS,
  type BltiPosition,
  type PositionalPerformance,
} from "../lib/blti-positional-dominance";

import {
  BLTI_PROPRIETARY_POLICY,
} from "../lib/blti-proprietary-policy";

import {
  calculateProprietaryValuation,
  type ProprietaryValuationInput,
} from "../lib/blti-proprietary-valuation";

import {
  buildProprietaryCatalog,
  evaluateProprietaryCatalogTrade,
  type ProprietaryCatalogPlayer,
} from "../lib/blti-proprietary-catalog";

function near(
  actual: number,
  expected: number
) {
  assert.ok(
    Math.abs(actual - expected) < 0.000001,
    `Expected ${expected}; received ${actual}`
  );
}

const positions: BltiPosition[] = [
  "QB", "RB", "WR", "TE", "DEF", "K",
];

// Test 1: Smooth scarcity curve.

for (const position of ["QB", "TE"] as const) {
  near(
    getReplacementScarcityMultiplier(
      position, 0, 10
    ),
    0
  );

  near(
    getReplacementScarcityMultiplier(
      position, 2.5, 10
    ),
    0.15625
  );

  near(
    getReplacementScarcityMultiplier(
      position, 5, 10
    ),
    0.5
  );

  near(
    getReplacementScarcityMultiplier(
      position, 7.5, 10
    ),
    0.84375
  );

  near(
    getReplacementScarcityMultiplier(
      position, 10, 10
    ),
    1
  );

  near(
    getReplacementScarcityMultiplier(
      position, 20, 10
    ),
    1
  );

  near(
    getReplacementScarcityMultiplier(
      position, -5, 10
    ),
    0
  );

  near(
    getReplacementScarcityMultiplier(
      position, 5, 0
    ),
    0
  );

  let previous = 0;

  for (let i = 0; i <= 100; i++) {
    const current =
      getReplacementScarcityMultiplier(
        position, i / 10, 10
      );

    assert.ok(current >= previous);
    assert.ok(current >= 0 && current <= 1);

    previous = current;
  }
}

assert.throws(() =>
  getReplacementScarcityMultiplier(
    "QB", NaN, 10
  )
);

console.log(
  "PASS: Smooth, bounded scarcity adjustment"
);

// Test 2: Unaffected positions.

for (
  const position of ["RB", "WR", "DEF", "K"] as const
) {
  assert.equal(
    getReplacementScarcityMultiplier(
      position, 0, 10
    ),
    1
  );

  assert.equal(
    getReplacementScarcityMultiplier(
      position, 5, 10
    ),
    1
  );
}

console.log(
  "PASS: RB, WR, DEF and K multipliers unchanged"
);

// Synthetic production pool.

const pool: PositionalPerformance[] = [];

for (const position of positions) {
  for (let i = 0; i < 30; i++) {
    const points =
      position === "QB"
        ? 32 - i * 0.7
        : position === "TE"
          ? 23 - i * 0.7
          : position === "RB" ||
            position === "WR"
            ? 29 - i * 0.7
            : 12 - i * 0.25;

    pool.push({
      id: `${position}-${i + 1}`,
      position,
      actualPointsPerGame: points,
      projectedPointsPerGame: points,
      gamesPlayed: 12,
    });
  }
}

// Independent reconstruction of the old formula
// for these deterministic fixtures.

function legacyScore(
  player: PositionalPerformance
): number {
  const position = player.position;

  const group = pool
    .filter(p => p.position === position)
    .sort(
      (a, b) =>
        b.actualPointsPerGame -
        a.actualPointsPerGame
    );

  const rank =
    group.findIndex(p => p.id === player.id) + 1;

  const starterCount =
    DEFAULT_POSITIONAL_SETTINGS.leagueSize *
    DEFAULT_POSITIONAL_SETTINGS.starters[position];

  const replacement =
    group[starterCount].actualPointsPerGame;

  const fifth =
    group[4].actualPointsPerGame;

  const above = Math.max(
    0,
    player.actualPointsPerGame - replacement
  );

  const elite = Math.max(
    0,
    player.actualPointsPerGame - fifth
  );

  const eliteMultiplier =
    position === "TE" && rank <= 3
      ? 2.5
      : position === "RB"
        ? 2
        : 1.5;

  const premium = Math.min(
    40,
    above * 2 + elite * eliteMultiplier
  );

  const rankComponent =
    Math.exp(
      -(rank - 1) / starterCount
    ) * 100;

  let score = Math.round(
    Math.min(
      BLTI_POSITIONAL_GRADE_CAPS[position],
      Math.max(
        0,
        rankComponent *
          BLTI_POSITIONAL_BASE_WEIGHTS[position] *
          0.60 +
          premium
      )
    ) * 10
  ) / 10;

  if (position === "K") {
    score = Math.min(
      score, rank <= 3 ? 15 : 3
    );
  }

  if (position === "DEF") {
    score = Math.min(
      score, rank <= 3 ? 20 : 8
    );
  }

  if (
    score > 95 &&
    (
      player.gamesPlayed < 8 ||
      elite < 8 ||
      above < 15
    )
  ) {
    score = 95;
  }

  return score;
}

const results =
  calculatePositionalDominance(pool);

const index = new Map(
  results.map(row => [row.id, row])
);

assert.equal(results.length, pool.length);

// Test 3: Exact legacy compatibility.

for (const player of pool) {
  const result = index.get(player.id)!;

  if (
    player.position !== "QB" &&
    player.position !== "TE"
  ) {
    assert.equal(
      result.positionalScore,
      legacyScore(player),
      player.id
    );
  }
}

console.log(
  "PASS: Unaffected positional scores match legacy"
);

// Test 4: Elite QB and TE preservation.

for (const position of ["QB", "TE"] as const) {
  for (let rank = 1; rank <= 5; rank++) {
    const id = `${position}-${rank}`;

    const player =
      pool.find(p => p.id === id)!;

    assert.equal(
      index.get(id)!.positionalScore,
      legacyScore(player)
    );
  }
}

console.log(
  "PASS: Elite QB and TE premiums preserved"
);

// Test 5: Lower-tier and replacement players.

for (const position of ["QB", "TE"] as const) {
  for (let rank = 6; rank <= 30; rank++) {
    const id = `${position}-${rank}`;

    const player =
      pool.find(p => p.id === id)!;

    const score =
      index.get(id)!.positionalScore!;

    assert.ok(
      score <= legacyScore(player)
    );

    if (rank >= 11) {
      assert.equal(score, 0);
    }
  }

  assert.ok(
    index.get(`${position}-8`)!
      .positionalScore! <
    legacyScore(
      pool.find(
        p => p.id === `${position}-8`
      )!
    )
  );
}

console.log(
  "PASS: Mid-tier and replacement premiums reduced"
);

// Test 6: Missing and tied evidence.

const incomplete =
  calculatePositionalDominance(
    pool.filter(
      p => p.position === "QB"
    ).slice(0, 5)
  );

assert.ok(
  incomplete.every(
    row =>
      row.positionalScore === null &&
      !row.coverageComplete
  )
);

const tied =
  calculatePositionalDominance(
    Array.from({ length: 15 }, (_, i) => ({
      id: `tied-${i}`,
      position: "TE" as const,
      actualPointsPerGame: 10,
      projectedPointsPerGame: 10,
      gamesPlayed: 12,
    }))
  );

assert.ok(
  tied.every(
    row => row.positionalScore === 0
  )
);

console.log(
  "PASS: Missing evidence and tied production"
);

// Test 7: Full proprietary catalog.

const now =
  Date.parse("2026-12-28T19:00:00Z");

const catalogPlayers: ProprietaryCatalogPlayer[] =
  pool.map(player => ({
    id: player.id,
    name: player.id,
    position: player.position,
    season: 2026,
    phase: "playoffs",
    observedAt: new Date(now).toISOString(),
    identityVerified: true,
    currentSeasonEligible: true,
    marketGrade: 50,
    independentMarketSources: 1,
    generationalEvidenceVerified: false,
    production: {
      position: player.position,
      actualPointsPerGame:
        player.actualPointsPerGame,
      projectedPointsPerGame:
        player.projectedPointsPerGame,
      gamesPlayed: 12,
      remainingTeamGames: 3,
      expectedAvailableGames: 3,
      workloadGrade: null,
      projectionIncludesAvailability: false,
    },
  }));

const catalog =
  buildProprietaryCatalog({
    season: 2026,
    players: catalogPlayers,
    now,
  });

assert.equal(
  catalog.valuedPlayerCount,
  pool.length
);

assert.equal(
  catalog.lineupSettingsVerified,
  false
);

assert.equal(
  catalog.historicalCalibrationVerified,
  false
);

assert.equal(
  catalog.officialRulingsEnabled,
  false
);

for (const player of catalog.players) {
  assert.ok(
    player.grade !== null &&
    player.grade >= 0 &&
    player.grade <= 100
  );
}

console.log(
  "PASS: Full catalog and unverified lineup safeguards"
);

// Test 8: Availability and market confidence.

const base: ProprietaryValuationInput = {
  ...catalogPlayers.find(
    p => p.id === "QB-8"
  )!,
  positionalDominanceGrade:
    index.get("QB-8")!.positionalScore,
  now,
};

const healthy =
  calculateProprietaryValuation(base);

const injured =
  calculateProprietaryValuation({
    ...base,
    production: {
      ...base.production,
      expectedAvailableGames: 1,
    },
  });

const out =
  calculateProprietaryValuation({
    ...base,
    production: {
      ...base.production,
      expectedAvailableGames: 0,
    },
  });

assert.ok(
  injured.grade! < healthy.grade!
);

assert.equal(out.grade, 0);

assert.equal(
  healthy.components?.marketConfidenceMultiplier,
  0.5
);

assert.equal(
  healthy.components?.marketVerified,
  false
);

console.log(
  "PASS: Injury and market confidence safeguards"
);

// Test 9: Trade evaluation.

const trade =
  evaluateProprietaryCatalogTrade(
    catalog,
    ["RB-1"],
    ["WR-2", "TE-1"],
    now
  );

assert.equal(
  trade.status,
  "calculated"
);

assert.equal(
  trade.officialRulingsEnabled,
  false
);

assert.equal(
  trade.assessment?.waiverAdditionValueA,
  0
);

assert.equal(
  trade.assessment?.waiverAdditionValueB,
  0
);

assert.equal(
  BLTI_PROPRIETARY_POLICY.maximumTradeGap,
  25
);

assert.equal(
  BLTI_PROPRIETARY_POLICY.maximumPlayersPerSide,
  3
);

assert.equal(
  BLTI_PROPRIETARY_POLICY.passingTouchdownPoints,
  6
);

assert.equal(
  BLTI_PROPRIETARY_POLICY.minimumIndependentMarketSources,
  3
);

assert.equal(
  BLTI_PROPRIETARY_POLICY.version,
  "4.3.0-experimental"
);

assert.equal(
  BLTI_PROPRIETARY_POLICY.officialRulingsEnabled,
  false
);

console.log(
  "PASS: Trade rules and official safeguards"
);

console.log(
  "All BLTI 4.3 scarcity regression tests passed."
);
