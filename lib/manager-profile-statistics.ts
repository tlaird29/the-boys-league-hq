
import type {
  LeagueHistoricalRecords,
} from "./league-data-provider";

export function getManagerProfileStatistics(
  records: LeagueHistoricalRecords | null,
  managerId: string
) {
  const profile =
    records?.managerProfiles.find(
      item => item.managerId === managerId
    );

  const stats = profile?.statistics;
  const career = stats?.career;
  const titles = profile?.championships;

  function number(
    value: number | null | undefined
  ) {
    return value == null
      ? "—"
      : value.toLocaleString("en-US");
  }

  function decimal(
    value: number | null | undefined
  ) {
    return value == null
      ? "—"
      : value.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  }

  const winPercentage =
    career?.winPercentage == null
      ? "—"
      : `${career.winPercentage.toFixed(1)}%`;

  const hasGames =
    (career?.games ?? 0) > 0;

  return {
    available: Boolean(profile),

    wins: number(career?.wins),

    championships:
      number(titles?.championships),

    winPercentage,

    runnerUpFinishes:
      number(titles?.runnerUpFinishes),

    championshipSeasons:
      titles?.championshipSeasons ?? [],

    teamHistory:
      profile?.teamNames?.bySeason ?? [],

    categories: [
      {
        label: "Lifetime Wins",
        value: number(career?.wins),
      },
      {
        label: "Lifetime Losses",
        value: number(career?.losses),
      },
      {
        label: "Lifetime Ties",
        value: number(career?.ties),
      },
      {
        label: "Lifetime Win %",
        value: winPercentage,
      },
      {
        label: "Seasons Played",
        value: number(stats?.seasonsPlayed),
      },
      {
        label: "Total Games",
        value: number(career?.games),
      },
      {
        label: "Regular-Season Record",
        value: stats
          ? `${stats.regularSeason.wins}-${stats.regularSeason.losses}-${stats.regularSeason.ties}`
          : "—",
      },
      {
        label: "Playoff Record",
        value: stats
          ? `${stats.playoffs.wins}-${stats.playoffs.losses}-${stats.playoffs.ties}`
          : "—",
      },
      {
        label: "Playoff Wins",
        value: number(stats?.playoffs.wins),
      },
      {
        label: "Championships",
        value: number(titles?.championships),
      },
      {
        label: "Championship Appearances",
        value: number(
          titles?.championshipAppearances
        ),
      },
      {
        label: "Runner-Up Finishes",
        value: number(
          titles?.runnerUpFinishes
        ),
      },
      {
        label: "Lifetime Points For",
        value: decimal(career?.pointsFor),
      },
      {
        label: "Lifetime Points Against",
        value: decimal(career?.pointsAgainst),
      },
      {
        label: "Point Differential",
        value: decimal(
          career
            ? career.pointsFor -
              career.pointsAgainst
            : null
        ),
      },
      {
        label: "Average Points Per Game",
        value: decimal(career?.pointsPerGame),
      },
      {
        label: "Longest Winning Streak",
        value: number(
          hasGames
            ? stats?.longestWinStreak
            : null
        ),
      },
      {
        label: "Longest Losing Streak",
        value: number(
          hasGames
            ? stats?.longestLossStreak
            : null
        ),
      },
    ],
  };
}
