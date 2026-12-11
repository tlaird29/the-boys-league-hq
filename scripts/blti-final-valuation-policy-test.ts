import assert from "node:assert/strict";

import {
  calculatePositionalDominance,
  type BltiPosition,
  type PositionalPerformance,
} from "../lib/blti-positional-dominance";

import {
  evaluateInjuryValuation,
} from "../lib/blti-injury-valuation";

const positions: BltiPosition[] = [
  "RB", "WR", "TE", "QB", "DEF", "K",
];

const players: PositionalPerformance[] =
  positions.flatMap(position =>
    Array.from({ length: 32 }, (_, index) => {
      const maximum =
        position === "RB" ? 28 :
        position === "WR" ? 25 :
        position === "TE" ? 23 :
        position === "QB" ? 30 :
        position === "DEF" ? 12 : 11;

      const points = Math.max(
        1,
        maximum - index * 0.7
      );

      return {
        id: `${position}-${index + 1}`,
        position,
        actualPointsPerGame: points,
        projectedPointsPerGame: points,
        gamesPlayed: 12,
      };
    })
  );

const grades =
  calculatePositionalDominance(players);

assert.equal(grades.length, players.length);

for (const player of grades) {
  assert.notEqual(
    player.positionalScore,
    null
  );

  assert.ok(
    player.positionalScore! >= 0 &&
    player.positionalScore! <= 99.9
  );

  if (player.position === "K") {
    assert.ok(
      player.positionalScore! <=
      (player.positionalRank <= 3 ? 15 : 3)
    );
  }

  if (player.position === "DEF") {
    assert.ok(
      player.positionalScore! <=
      (player.positionalRank <= 3 ? 20 : 8)
    );
  }

  if (player.position === "QB") {
    assert.ok(player.positionalScore! <= 80);
  }
}

const rb1 = grades.find(
  player => player.id === "RB-1"
)!;

const te1 = grades.find(
  player => player.id === "TE-1"
)!;

const te10 = grades.find(
  player => player.id === "TE-10"
)!;

assert.ok(
  rb1.positionalScore! >
  te1.positionalScore!
);

assert.ok(
  te1.positionalScore! >
  te10.positionalScore!
);

const rookie = calculatePositionalDominance([
  ...players,
  {
    id: "rookie-rb",
    position: "RB",
    actualPointsPerGame: 22,
    projectedPointsPerGame: 22,
    gamesPlayed: 3,
  },
]);

assert.notEqual(
  rookie.find(
    player => player.id === "rookie-rb"
  )?.positionalScore,
  null
);

const injury = evaluateInjuryValuation({
  baseValue: 80,
  availability: "out",
  retrievedAt: new Date().toISOString(),
  sourceAgreementVerified: true,
  expectedGamesMissed: 2,
  remainingFantasyGames: 4,
});

assert.equal(injury.adjustedValue, 40);

const unverified = evaluateInjuryValuation({
  baseValue: 80,
  availability: "out",
  retrievedAt: new Date().toISOString(),
  sourceAgreementVerified: false,
  expectedGamesMissed: 2,
  remainingFantasyGames: 4,
});

assert.equal(unverified.adjustedValue, 80);

console.log(
  "BLTI valuation policy tests passed."
);

console.table(
  grades.filter(
    player => player.positionalRank <= 3
  ).map(player => ({
    position: player.position,
    rank: player.positionalRank,
    grade: player.positionalScore,
  }))
);
