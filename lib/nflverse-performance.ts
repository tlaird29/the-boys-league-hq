
import type {
  NflPlayerWeek,
} from "./nflverse-player-source";

import {
  LEAGUE_SCORING_SETTINGS,
} from "./league-scoring-settings";

export const BOYS_FANTASY_SCORING = {
  ...LEAGUE_SCORING_SETTINGS.offense,

  version:
    LEAGUE_SCORING_SETTINGS.version,

  settingsVerified:
    LEAGUE_SCORING_SETTINGS
      .verification
      .completeSettingsConfirmed,

  historicalSettingsVerified:
    LEAGUE_SCORING_SETTINGS
      .verification
      .historicalSettingsConfirmed,
} as const;

export type ExtendedNflPlayerWeek =
  NflPlayerWeek & {
    returnTouchdowns?: number;

    offensiveFumbleReturnTouchdowns?: number;
  };

function round(value: number) {
  return Math.round(
    value * 100
  ) / 100;
}

function average(values: number[]) {
  if (!values.length) return null;

  return round(
    values.reduce(
      (total, value) =>
        total + value,
      0
    ) / values.length
  );
}

export function calculateBoysFantasyScore(
  game: ExtendedNflPlayerWeek
) {
  const yardage = [
    game.passingYards,
    game.rushingYards,
    game.receivingYards,
  ];

  const counts = [
    game.passingTouchdowns,
    game.interceptions,
    game.passingTwoPointConversions,
    game.rushingTouchdowns,
    game.rushingTwoPointConversions,
    game.receptions,
    game.receivingTouchdowns,
    game.receivingTwoPointConversions,
    game.fumblesLost,
  ];

  if (
    yardage.some(
      value =>
        !Number.isFinite(value) ||
        !Number.isInteger(value)
    ) ||
    counts.some(
      value =>
        !Number.isInteger(value) ||
        value < 0
    )
  ) {
    throw new Error(
      "Invalid player statistics."
    );
  }

  const issues: string[] = [];

  function optionalCount(
    value: number | undefined,
    label: string
  ) {
    if (value === undefined) {
      issues.push(
        `Missing scoring category: ${label}.`
      );

      return 0;
    }

    if (
      !Number.isInteger(value) ||
      value < 0
    ) {
      throw new Error(
        `Invalid scoring category: ${label}.`
      );
    }

    return value;
  }

  const returnTouchdowns =
    optionalCount(
      game.returnTouchdowns,
      "Return touchdowns"
    );

  const fumbleReturnTouchdowns =
    optionalCount(
      game.offensiveFumbleReturnTouchdowns,
      "Offensive fumble return touchdowns"
    );

  const scoring =
    BOYS_FANTASY_SCORING;

  const passing =
    game.passingYards *
      scoring.passingYard +
    game.passingTouchdowns *
      scoring.passingTouchdown +
    game.interceptions *
      scoring.interception;

  const rushing =
    game.rushingYards *
      scoring.rushingYard +
    game.rushingTouchdowns *
      scoring.rushingTouchdown;

  const receiving =
    game.receptions *
      scoring.reception +
    game.receivingYards *
      scoring.receivingYard +
    game.receivingTouchdowns *
      scoring.receivingTouchdown;

  const conversions =
    (
      game.passingTwoPointConversions +
      game.rushingTwoPointConversions +
      game.receivingTwoPointConversions
    ) * scoring.twoPointConversion;

  const turnovers =
    game.fumblesLost *
    scoring.fumbleLost;

  const returns =
    returnTouchdowns *
    scoring.returnTouchdown;

  const fumbleReturns =
    fumbleReturnTouchdowns *
    scoring.offensiveFumbleReturnTouchdown;

  const scoringCategoriesComplete =
    issues.length === 0;

  const seasonSettingsConfirmed =
    game.season ===
    LEAGUE_SCORING_SETTINGS.season;

  if (!seasonSettingsConfirmed) {
    issues.push(
      "Historical scoring settings have not been confirmed."
    );
  }

  const points = round(
    passing +
    rushing +
    receiving +
    conversions +
    turnovers +
    returns +
    fumbleReturns
  );

  return {
    points,

    scoringVersion:
      scoring.version,

    breakdown: {
      passing: round(passing),

      rushing: round(rushing),

      receiving: round(receiving),

      conversions: round(conversions),

      turnovers: round(turnovers),

      returns: round(returns),

      fumbleReturns:
        round(fumbleReturns),
    },

    scoringCategoriesComplete,

    seasonSettingsConfirmed,

    provisional: true,

    scoringReconciled: false,

    readyForOfficialValuation: false,

    issues,
  };
}

export function calculateBoysFantasyPoints(
  game: ExtendedNflPlayerWeek
) {
  return calculateBoysFantasyScore(
    game
  ).points;
}

export function buildNflPerformanceProfiles(
  games: readonly ExtendedNflPlayerWeek[],
  season: number,
  throughWeek: number
) {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek >
      (season === 2020 ? 17 : 18)
  ) {
    throw new Error(
      "Invalid performance cutoff."
    );
  }

  const grouped =
    new Map<
      string,
      ExtendedNflPlayerWeek[]
    >();

  const seen = new Set<string>();

  for (const game of games) {
    if (
      game.season !== season ||
      game.seasonType !== "REG" ||
      game.week > throughWeek
    ) {
      continue;
    }

    if (
      !game.playerId.trim() ||
      !Number.isInteger(game.week) ||
      game.week < 1
    ) {
      throw new Error(
        "Invalid player identity or week."
      );
    }

    const workload = [
      game.targets,
      game.carries,
      game.passingAttempts,
    ];

    if (
      workload.some(
        value =>
          !Number.isInteger(value) ||
          value < 0
      )
    ) {
      throw new Error(
        "Invalid player workload."
      );
    }

    const key =
      `${game.playerId}:${game.week}`;

    if (seen.has(key)) {
      throw new Error(
        `Duplicate player performance: ${key}`
      );
    }

    seen.add(key);

    const history =
      grouped.get(game.playerId) ?? [];

    history.push(game);

    grouped.set(
      game.playerId,
      history
    );
  }

  const profiles =
    Array.from(grouped.entries()).map(
      ([playerId, history]) => {
        const ordered =
          [...history].sort(
            (a, b) => a.week - b.week
          );

        const latest =
          ordered[ordered.length - 1];

        const recent5 =
          ordered.slice(-5);

        const scores =
          ordered.map(
            calculateBoysFantasyScore
          );

        const points =
          scores.map(
            score => score.points
          );

        const recent3Points =
          points.slice(-3);

        const recent5Points =
          points.slice(-5);

        const seasonAverage =
          average(points);

        const recent3Average =
          average(recent3Points);

        const recent5Average =
          average(recent5Points);

        const exactMean =
          points.reduce(
            (total, value) =>
              total + value,
            0
          ) / points.length;

        const variance =
          points.reduce(
            (total, value) =>
              total +
              (value - exactMean) ** 2,
            0
          ) / points.length;

        const weightedRecent =
          recent5Points.reduce(
            (total, value, i) =>
              total +
              value * (i + 1),
            0
          );

        const totalWeight =
          recent5Points.reduce(
            (total, _, i) =>
              total + i + 1,
            0
          );

        const weightedAverage =
          round(
            weightedRecent /
            totalWeight
          );

        const issues =
          new Set<string>();

        for (const score of scores) {
          for (const issue of score.issues) {
            issues.add(issue);
          }
        }

        if (ordered.length < 3) {
          issues.add(
            "Limited performance sample."
          );
        }

        if (
          latest.week <
          throughWeek - 1
        ) {
          issues.add(
            "No recent recorded player statistics."
          );
        }

        if (
          ordered.some(
            game =>
              game.position !==
              latest.position
          )
        ) {
          issues.add(
            "Player position changed during sample."
          );
        }

        const scoringCategoriesComplete =
          scores.every(
            score =>
              score.scoringCategoriesComplete
          );

        const seasonSettingsConfirmed =
          scores.every(
            score =>
              score.seasonSettingsConfirmed
          );

        return {
          playerId,

          playerName:
            latest.playerName,

          position:
            latest.position,

          lastRecordedTeam:
            latest.team,

          season,
          throughWeek,

          recordedGames:
            ordered.length,

          latestRecordedWeek:
            latest.week,

          totalFantasyPoints:
            round(
              points.reduce(
                (total, value) =>
                  total + value,
                0
              )
            ),

          seasonAverage,

          recent3Average,

          recent5Average,

          weightedRecentAverage:
            weightedAverage,

          performanceTrend:
            recent3Average !== null &&
            seasonAverage !== null
              ? round(
                  recent3Average -
                  seasonAverage
                )
              : null,

          highestRecordedScore:
            Math.max(...points),

          lowestRecordedScore:
            Math.min(...points),

          scoringStandardDeviation:
            round(
              Math.sqrt(variance)
            ),

          recentTargetsPerGame:
            average(
              recent5.map(
                game => game.targets
              )
            ),

          recentCarriesPerGame:
            average(
              recent5.map(
                game => game.carries
              )
            ),

          recentPassingAttemptsPerGame:
            average(
              recent5.map(
                game =>
                  game.passingAttempts
              )
            ),

          recentTouchesPerGame:
            average(
              recent5.map(
                game =>
                  game.carries +
                  game.receptions
              )
            ),

          recentOpportunitiesPerGame:
            average(
              recent5.map(
                game =>
                  game.carries +
                  game.targets
              )
            ),

          recordedGameScores:
            ordered.map((game, i) => ({
              week: game.week,

              points:
                scores[i].points,

              scoringCategoriesComplete:
                scores[i]
                  .scoringCategoriesComplete,

              provisional: true,
            })),

          sampleSizeSufficient:
            ordered.length >= 3,

          scoringCategoriesComplete,

          seasonSettingsConfirmed,

          availabilityVerified: false,

          projectionVerified: false,

          scoringVerified: false,

          readyForOfficialValuation:
            false,

          issues:
            [...issues],
        };
      }
    );

  return {
    source: "nflverse",

    scoringVersion:
      BOYS_FANTASY_SCORING.version,

    season,
    throughWeek,

    players: profiles.sort(
      (a, b) =>
        (
          b.weightedRecentAverage -
          a.weightedRecentAverage
        ) ||
        a.playerId.localeCompare(
          b.playerId
        )
    ),

    totalPlayers:
      profiles.length,

    completeScoringProfiles:
      profiles.filter(
        player =>
          player.scoringCategoriesComplete
      ).length,

    incompleteScoringProfiles:
      profiles.filter(
        player =>
          !player.scoringCategoriesComplete
      ).length,

    officialRulingsEnabled: false,

    scoringSettingsVerified: false,

    availabilityVerified: false,

    marketValuesIncluded: false,

    automaticUpdatesEnabled: false,
  };
}
