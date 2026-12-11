import type {
  fetchBltiSpecialTeamsRows,
} from "./blti-nflverse-special-teams-source";

type Dataset = Awaited<
  ReturnType<
    typeof fetchBltiSpecialTeamsRows
  >
>;

export function diagnoseBltiSpecialTeamsSource(
  dataset: Dataset
) {
  const summarize = (
    source:
      Dataset["kickers"] |
      Dataset["defenses"]
  ) => {
    const identities = new Set(
      source.records.map(
        row => row.sourceId
      )
    );

    const teams = new Set(
      source.records.map(
        row => row.team
      )
    );

    const latestWeek =
      source.records.reduce(
        (maximum, row) =>
          Math.max(maximum, row.week),
        0
      );

    const games = new Map<
      string,
      number
    >();

    for (const row of source.records) {
      games.set(
        row.sourceId,
        (games.get(row.sourceId) ?? 0) + 1
      );
    }

    return {
      status: source.status,
      reason: source.reason,
      sourceUrl: source.sourceUrl,
      recordCount: source.records.length,
      uniquePlayers: identities.size,
      uniqueTeams: teams.size,
      latestWeek,
      minimumHistoryPlayers:
        [...games.values()].filter(
          count => count >= 3
        ).length,
      currentWeekPresent:
        latestWeek === dataset.throughWeek,
    };
  };

  const kickers =
    summarize(dataset.kickers);

  const defenses =
    summarize(dataset.defenses);

  const issues: string[] = [];

  if (kickers.status !== "retrieved") {
    issues.push(
      "Kicker source unavailable."
    );
  }

  if (defenses.status !== "retrieved") {
    issues.push(
      "Defense source unavailable."
    );
  }

  if (kickers.minimumHistoryPlayers < 24) {
    issues.push(
      "Insufficient kicker history."
    );
  }

  if (defenses.uniqueTeams !== 32) {
    issues.push(
      "Incomplete NFL defense coverage."
    );
  }

  if (
    !kickers.currentWeekPresent ||
    !defenses.currentWeekPresent
  ) {
    issues.push(
      "Latest completed week missing."
    );
  }

  return {
    season: dataset.season,
    throughWeek: dataset.throughWeek,
    retrievedAt: dataset.retrievedAt,
    kickers,
    defenses,
    issues,
    status:
      issues.length === 0
        ? "retrieved"
        : "incomplete",
    scoringVerified: false,
    sourceCoverageVerified: false,
    officialRulingsEnabled: false,
  };
}