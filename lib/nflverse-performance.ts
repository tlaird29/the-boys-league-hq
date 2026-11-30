
import type {
  NflPlayerWeek,
} from "./nflverse-player-source";

export const BOYS_FANTASY_SCORING = {
  version: "1.0-provisional",

  passingYard: 0.04,

  passingTouchdown: 6,

  interception: -2,

  rushingYard: 0.1,

  rushingTouchdown: 6,

  reception: 1,

  receivingYard: 0.1,

  receivingTouchdown: 6,

  twoPointConversion: 2,

  fumbleLost: -2,

  settingsVerified: false,
} as const;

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

export function calculateBoysFantasyPoints(
  game: NflPlayerWeek
) {
  const stats = [
    game.passingYards,
    game.passingTouchdowns,
    game.interceptions,
    game.passingTwoPointConversions,
    game.rushingYards,
    game.rushingTouchdowns,
    game.rushingTwoPointConversions,
    game.receptions,
    game.receivingYards,
    game.receivingTouchdowns,
    game.receivingTwoPointConversions,
    game.fumblesLost,
  ];

  if (
    stats.some(
      value => !Number.isFinite(value)
    )
  ) {
    throw new Error(
      "Invalid player statistics."
    );
  }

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

  return round(
    passing +
    rushing +
    receiving +
    conversions +
    turnovers
  );
}

export function buildNflPerformanceProfiles(
  games: readonly NflPlayerWeek[],
  season: number,
  throughWeek: number
) {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > 18
  ) {
    throw new Error(
      "Invalid performance cutoff."
    );
  }

  const grouped =
    new Map<string, NflPlayerWeek[]>();

  const seen = new Set<string>();

  for (const game of games) {
    if (
      game.season !== season ||
      game.seasonType !== "REG" ||
      game.week > throughWeek
    ) {
      continue;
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

        const recent3 =
          ordered.slice(-3);

        const recent5 =
          ordered.slice(-5);

        const points =
          ordered.map(
            calculateBoysFantasyPoints
          );

        const seasonAverage =
          average(points);

        const recent3Average =
          average(
            recent3.map(
              calculateBoysFantasyPoints
            )
          );

        const recent5Average =
          average(
            recent5.map(
              calculateBoysFantasyPoints
            )
          );

        const variance =
          points.reduce(
            (total, value) =>
              total +
              (
                value -
                (seasonAverage ?? 0)
              ) ** 2,
            0
          ) / points.length;

        const weightedRecent =
          recent5.reduce(
            (total, game, i) =>
              total +
              calculateBoysFantasyPoints(
                game
              ) * (i + 1),
            0
          );

        const totalWeight =
          recent5.reduce(
            (total, _, i) =>
              total + i + 1,
            0
          );

        const weightedAverage =
          round(
            weightedRecent /
            totalWeight
          );

        const issues: string[] = [];

        if (ordered.length < 3) {
          issues.push(
            "Limited performance sample."
          );
        }

        if (
          latest.week <
          throughWeek - 1
        ) {
          issues.push(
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
          issues.push(
            "Player position changed during sample."
          );
        }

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
            ordered.map(game => ({
              week: game.week,

              points:
                calculateBoysFantasyPoints(
                  game
                ),
            })),

          sampleSizeSufficient:
            ordered.length >= 3,

          availabilityVerified: false,

          projectionVerified: false,

          scoringVerified: false,

          readyForOfficialValuation:
            false,

          issues,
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

    totalPlayers: profiles.length,

    officialRulingsEnabled: false,

    scoringSettingsVerified: false,

    availabilityVerified: false,

    marketValuesIncluded: false,

    automaticUpdatesEnabled: false,
  };
}
