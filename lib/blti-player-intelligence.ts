import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import {
  buildBltiInjuryEvidence,
} from "./blti-player-injury-evidence";

export const BLTI_PLAYER_INTELLIGENCE_POLICY = {
  version: "4.5.0-experimental",
  maximumInjuryAgeHours: 48,
  automaticReturnDatesVerified: false,
  championshipWeekVerified: false,
  defenseScoringVerified: false,
  officialRulingsEnabled: false,
} as const;

export function buildAutomaticInjuryIntelligence(
  players: readonly StandalonePlayer[],
  retrievedAt: string,
  now = Date.now()
) {
  const age =
    (now - Date.parse(retrievedAt)) / 3600000;

  const fresh =
    Number.isFinite(age) &&
    age >= 0 &&
    age <= BLTI_PLAYER_INTELLIGENCE_POLICY
      .maximumInjuryAgeHours;

  const ids = new Set<string>();
  let duplicateIdentities = false;

  for (const player of players) {
    if (!player.id.trim() || ids.has(player.id)) {
      duplicateIdentities = true;
    }

    ids.add(player.id);
  }

  const usable =
    fresh &&
    !duplicateIdentities &&
    players.length > 0;

  const evidence = buildBltiInjuryEvidence(
    usable ? players : [],
    retrievedAt
  );

  return {
    ...evidence,
    status: usable
      ? "reported-designations" as const
      : "unavailable" as const,
    fresh,
    duplicateIdentities,
    automaticSourceConnected: usable,
    underlyingReportFreshnessVerified: false,
    automaticReturnDatesVerified: false,
    automaticSeasonEndingClassificationEnabled: false,
    automaticValuationAdjustmentEnabled: false,
    championshipWeekVerified: false,
    officialRulingsEnabled: false,
  };
}

export function summarizeDefenseIntelligence(
  records: readonly {
    team: string;
    week: number;
    statistics: Record<string, number>;
  }[]
) {
  const categories = [
    "def_sacks",
    "def_interceptions",
    "fumble_recovery_opp",
    "def_tackles_for_loss",
    "def_tds",
    "special_teams_tds",
    "def_safeties",
    "def_punt_blocks",
    "def_pat_blocks",
    "def_fg_blocks",
  ];

  const coverage = categories.map(category => {
    const available = records.filter(row => {
      const value = row.statistics[category];

      return Number.isFinite(value) && value >= 0;
    }).length;

    return {
      category,
      availableRecords: available,
      totalRecords: records.length,
      coveragePercent: records.length
        ? Math.round(
            available / records.length * 1000
          ) / 10
        : 0,
      complete:
        records.length > 0 &&
        available === records.length,
    };
  });

  const keys = records.map(
    row => `${row.team}:${row.week}`
  );

  return {
    coverage,
    teamCount: new Set(
      records.map(row => row.team)
    ).size,
    recordCount: records.length,
    duplicateTeamWeeks:
      new Set(keys).size !== keys.length,
    allReportedCategoriesComplete:
      coverage.every(row => row.complete),
    pointsAllowedVerified: false,
    extraPointReturnsVerified: false,
    touchdownClassificationVerified: false,
    scoringComplete: false,
    valuationEnabled: false,
    officialRulingsEnabled: false,
  };
}
