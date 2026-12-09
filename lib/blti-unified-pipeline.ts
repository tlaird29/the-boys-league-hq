
import {
  buildBltiAbsolutePipeline,
  type BltiPipelineInput,
} from "./blti-absolute-pipeline";

import {
  reconcileBltiFullPool,
} from "./blti-full-player-pool";

import {
  calculateBltiSpecialValue,
  type BltiSpecialValuationInput,
} from "./blti-special-teams-valuation";

import {
  type BltiFullPosition,
} from "./blti-special-teams-policy";

import {
  validateSpecialScoring,
  type BltiSpecialScoringSettings,
} from "./blti-special-teams-scoring";

import {
  validBltiGrade,
} from "./blti-absolute-policy";

export type BltiUnifiedPlayer = {

  id: string;

  name: string;

  team: string;

  position: BltiFullPosition;

  season: number;

  grade: number | null;

  projectedPointsPerGame: number | null;

  classification: string | null;

  confidence:
    "corroborated" |
    "provisional" |
    "unavailable";
};

export type BltiUnifiedInput = {

  offensive: BltiPipelineInput;

  rosterPositions: readonly string[];

  specialScoring: BltiSpecialScoringSettings;

  specialEvidence:
    readonly BltiSpecialValuationInput[];
};

export function buildBltiUnifiedPipeline(
  input: BltiUnifiedInput
) {

  const now =
    input.offensive.now ?? Date.now();

  const season =
    input.offensive.pool.season;

  const pool =
    reconcileBltiFullPool(

      input.offensive.pool,

      input.rosterPositions,

      now
    );

  const issues = [...pool.issues];

  const players: BltiUnifiedPlayer[] = [];

  const specialEvidence = new Map<
    string,
    BltiSpecialValuationInput
  >();

  for (const row of input.specialEvidence) {

    if (

      specialEvidence.has(row.playerId) ||

      row.season !== season

    ) {

      issues.push(
        "Duplicate or cross-season special teams evidence."
      );

      continue;
    }

    specialEvidence.set(
      row.playerId,
      row
    );
  }

  if (

    pool.specialPlayers.length > 0 &&

    !validateSpecialScoring(

      input.specialScoring,

      season,

      pool.leagueKey
    )

  ) {

    issues.push(
      "Special teams scoring is incomplete or unverified."
    );
  }

  if (issues.length === 0) {

    const offensive =
      buildBltiAbsolutePipeline({

        ...input.offensive,

        now,
      });

    issues.push(
      ...offensive.issues
    );

    if (offensive.status !== "blocked") {

      for (const row of offensive.valuations) {

        players.push({

          id: row.player.playerId,

          name: row.player.name,

          team: row.player.nflTeam,

          position: row.player.position,

          season,

          grade: row.valuation.grade,

          projectedPointsPerGame:
            row.projection.projectedPointsPerGame,

          classification:
            row.valuation.classification,

          confidence:
            row.valuation.confidence,
        });
      }
    }

    for (const player of pool.specialPlayers) {

      const evidence =
        specialEvidence.get(
          player.playerId
        );

      if (

        !evidence ||

        evidence.position !==
          player.position

      ) {

        players.push({

          id: player.playerId,

          name: player.name,

          team: player.nflTeam,

          position: player.position,

          season,

          grade: null,

          projectedPointsPerGame: null,

          classification: null,

          confidence: "unavailable",
        });

        continue;
      }

      const value =
        calculateBltiSpecialValue({

          ...evidence,

          now,

          identityVerified: true,

          currentSeasonPoolVerified: true,

          eligible: true,
        });

      players.push({

        id: player.playerId,

        name: player.name,

        team: player.nflTeam,

        position: player.position,

        season,

        grade: value.grade,

        projectedPointsPerGame:
          value.projectedPointsPerGame,

        classification:
          value.classification,

        confidence:
          value.confidence,
      });
    }
  }

  const ready =
    issues.length === 0;

  const catalog =
    ready ? players : [];

  const valued =
    catalog.filter(

      player =>
        validBltiGrade(player.grade)
    );

  return {

    status:

      !ready

        ? "blocked" as const

        : valued.length === 0

          ? "unavailable" as const

          : "calculated" as const,

    season,

    leagueKey: pool.leagueKey,

    throughWeek:
      input.offensive.throughWeek,

    calculatedAt:
      new Date(now).toISOString(),

    players: catalog,

    eligiblePlayers:
      pool.players.length,

    valuedPlayers:
      valued.length,

    unresolvedPlayers:
      pool.players.length -
      valued.length,

    positionCounts:
      pool.positionCounts,

    issues: [...new Set(issues)],

    databaseWrites: 0,

    historicalCalibrationVerified: false,

    officialRulingsEnabled: false,
  };
}
