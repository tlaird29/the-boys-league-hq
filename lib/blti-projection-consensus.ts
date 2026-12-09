
import {
  medianBltiNumber,
} from "./blti-market-consensus";

import {
  roundBltiGrade,
  type BltiPosition,
} from "./blti-absolute-policy";

export type BltiScoringSettings = {
  passingYard: number;
  passingTouchdown: number;
  interception: number;
  rushingYard: number;
  rushingTouchdown: number;
  reception: number;
  receivingYard: number;
  receivingTouchdown: number;
  fumbleLost: number;
};

export type BltiProjectedStats = {
  passingYards: number;
  passingTouchdowns: number;
  interceptions: number;
  rushingYards: number;
  rushingTouchdowns: number;
  receptions: number;
  receivingYards: number;
  receivingTouchdowns: number;
  fumblesLost: number;
};

export type BltiProjectionRecord = {
  playerId: string;
  season: number;
  position: BltiPosition;
  source: string;
  independenceGroup: string;
  capturedAt: string;
  identityVerified: boolean;
  sourceAuthorized: boolean;
  horizon: "remaining-season";
  throughWeek: number;
  finalWeek: number;
  expectedGames: number;
  stats: BltiProjectedStats;
};

export function calculateBltiProjectedPoints(
  stats: BltiProjectedStats,
  scoring: BltiScoringSettings
): number {

  const values = [
    stats.passingYards,
    stats.passingTouchdowns,
    stats.interceptions,
    stats.rushingYards,
    stats.rushingTouchdowns,
    stats.receptions,
    stats.receivingYards,
    stats.receivingTouchdowns,
    stats.fumblesLost,
  ];

  if (
    values.some(
      value => !Number.isFinite(value)
    ) ||
    Object.values(scoring).some(
      value => !Number.isFinite(value)
    ) ||
    scoring.passingTouchdown !== 6 ||
    scoring.reception !== 1 ||
    [
      stats.passingTouchdowns,
      stats.interceptions,
      stats.rushingTouchdowns,
      stats.receptions,
      stats.receivingTouchdowns,
      stats.fumblesLost,
    ].some(value => value < 0)
  ) {
    throw new Error(
      "Invalid projection or scoring settings."
    );
  }

  return roundBltiGrade(
    stats.passingYards *
      scoring.passingYard +
    stats.passingTouchdowns *
      scoring.passingTouchdown +
    stats.interceptions *
      scoring.interception +
    stats.rushingYards *
      scoring.rushingYard +
    stats.rushingTouchdowns *
      scoring.rushingTouchdown +
    stats.receptions *
      scoring.reception +
    stats.receivingYards *
      scoring.receivingYard +
    stats.receivingTouchdowns *
      scoring.receivingTouchdown +
    stats.fumblesLost *
      scoring.fumbleLost
  );
}

export function buildBltiProjectionConsensus(
  input: {
    playerId: string;
    season: number;
    position: BltiPosition;
    throughWeek: number;
    finalWeek: number;
    scoring: BltiScoringSettings;
    records: readonly BltiProjectionRecord[];
    now?: number;
  }
) {

  const now =
    input.now ?? Date.now();

  const groups = new Map<
    string,
    {
      record: BltiProjectionRecord;
      points: number;
    }
  >();

  for (const row of input.records) {

    const capturedAt =
      Date.parse(row.capturedAt);

    const ageHours =
      (now - capturedAt) / 3600000;

    if (
      row.playerId !== input.playerId ||
      row.season !== input.season ||
      row.position !== input.position ||
      !row.identityVerified ||
      !row.sourceAuthorized ||
      !row.source.trim() ||
      !row.independenceGroup.trim() ||
      row.horizon !== "remaining-season" ||
      row.throughWeek !== input.throughWeek ||
      row.finalWeek !== input.finalWeek ||
      !Number.isFinite(ageHours) ||
      ageHours < 0 ||
      ageHours > 48 ||
      !Number.isFinite(row.expectedGames) ||
      row.expectedGames <= 0 ||
      row.expectedGames >
        input.finalWeek - input.throughWeek
    ) {
      continue;
    }

    try {

      const points =
        calculateBltiProjectedPoints(
          row.stats,
          input.scoring
        );

      const previous =
        groups.get(
          row.independenceGroup
        );

      if (
        !previous ||
        capturedAt >
          Date.parse(
            previous.record.capturedAt
          )
      ) {
        groups.set(
          row.independenceGroup,
          { record: row, points }
        );
      }

    } catch {
      continue;
    }
  }

  const selected =
    [...groups.values()];

  if (selected.length === 0) {
    return {
      playerId: input.playerId,
      season: input.season,
      sourceCount: 0,
      projectedPoints: null,
      projectedPointsPerGame: null,
      expectedGames: null,
      sources: [] as string[],
    };
  }

  return {
    playerId: input.playerId,
    season: input.season,
    sourceCount: selected.length,

    projectedPoints:
      roundBltiGrade(
        medianBltiNumber(
          selected.map(
            row => row.points
          )
        )
      ),

    projectedPointsPerGame:
      roundBltiGrade(
        medianBltiNumber(
          selected.map(
            row =>
              row.points /
              row.record.expectedGames
          )
        )
      ),

    expectedGames:
      medianBltiNumber(
        selected.map(
          row => row.record.expectedGames
        )
      ),

    sources:
      selected.map(
        row => row.record.source
      ).sort(),
  };
}
