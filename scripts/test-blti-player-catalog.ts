import assert from "node:assert/strict";

import {
  validateBltiPlayerCatalog,
  isBltiCatalogFresh,
} from "../lib/blti-player-catalog-validation";

import type {
  StandalonePlayer,
  StandalonePosition,
} from "../lib/blti-sleeper-player-source";

const teams = [
  "ARI", "ATL", "BAL", "BUF", "CAR", "CHI",
  "CIN", "CLE", "DAL", "DEN", "DET", "GB",
  "HOU", "IND", "JAX", "KC", "LV", "LAC",
  "LAR", "MIA", "MIN", "NE", "NO", "NYG",
  "NYJ", "PHI", "PIT", "SEA", "SF", "TB",
  "TEN", "WAS",
];

function player(
  position: StandalonePosition,
  index: number
): StandalonePlayer {
  return {
    id: `${position}-${index}`,
    name: `${position} Player ${index}`,
    team: teams[index % teams.length],
    position,
    active: true,
    injuryStatus: null,
    status: "Active",
    depthChartOrder: 1,
    gsisId: null,
    yahooId: null,
    source: "sleeper",
  };
}

const positions: StandalonePosition[] = [
  "QB", "RB", "WR", "TE", "DEF", "K",
];

const players = positions.flatMap(position =>
  Array.from(
    {
      length: position === "DEF" ? 32 : 120,
    },
    (_, index) => player(position, index)
  )
);

assert.equal(
  validateBltiPlayerCatalog(players).valid,
  true,
  "Complete catalog should pass."
);

assert.equal(
  validateBltiPlayerCatalog([]).valid,
  false,
  "Empty catalog must fail."
);

assert.equal(
  validateBltiPlayerCatalog(
    players.filter(row => row.position !== "K")
  ).valid,
  false,
  "Missing kicker coverage must fail."
);

assert.equal(
  validateBltiPlayerCatalog(
    players.filter(row => row.id !== "DEF-0")
  ).valid,
  false,
  "Missing NFL defense must fail."
);

assert.equal(
  validateBltiPlayerCatalog(
    [...players, players[0]]
  ).valid,
  false,
  "Duplicate player identity must fail."
);

assert.equal(
  validateBltiPlayerCatalog(
    players,
    players.length * 2
  ).valid,
  false,
  "Major coverage reduction must fail."
);

const now = Date.parse("2026-12-10T12:00:00Z");

assert.equal(
  isBltiCatalogFresh(
    "2026-12-10T00:00:00Z",
    now
  ),
  true
);

assert.equal(
  isBltiCatalogFresh(
    "2026-12-07T00:00:00Z",
    now
  ),
  false
);

assert.equal(
  isBltiCatalogFresh(
    "2026-12-11T00:00:00Z",
    now
  ),
  false
);

assert.equal(
  isBltiCatalogFresh("invalid-date", now),
  false
);

console.log("BLTI player catalog tests passed.");