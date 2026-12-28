import {
  summarizeDefenseIntelligence,
} from "./blti-player-intelligence";


import {
  loadExtendedSpecialStatistics,
} from "./blti-extended-special-statistics";

export async function loadBltiLiveDefenseEvidence(
  season: number,
  throughWeek: number
) {
  const source =
    await loadExtendedSpecialStatistics(
      season,
      throughWeek,
      "DEF"
    );

  const required = [
    "def_sacks",
    "def_interceptions",
    "fumble_recovery_opp",
    "def_tds",
    "special_teams_tds",
    "def_safeties",
    "def_punt_blocks",
    "def_pat_blocks",
    "def_fg_blocks",
    "def_tackles_for_loss",
  ];

  const teams = new Set(
    source.records.map(row => row.team)
  );

  const missingCategories =
    required.filter(category =>
      source.records.some(row =>
        typeof row.statistics[category] !==
        "number"
      )
    );

  const records = source.records.map(row => ({
    team: row.team,
    week: row.week,
    sacks:
      row.statistics.def_sacks ?? null,
    interceptions:
      row.statistics.def_interceptions ?? null,
    fumbleRecoveries:
      row.statistics.fumble_recovery_opp ?? null,
    tacklesForLoss:
      row.statistics.def_tackles_for_loss ?? null,
    defensiveTouchdowns:
      row.statistics.def_tds ?? null,
    specialTeamsTouchdowns:
      row.statistics.special_teams_tds ?? null,
    safeties:
      row.statistics.def_safeties ?? null,
    blockedPunts:
      row.statistics.def_punt_blocks ?? null,
    blockedExtraPoints:
      row.statistics.def_pat_blocks ?? null,
    blockedFieldGoals:
      row.statistics.def_fg_blocks ?? null,
  }));

  return {
    status: "partial-evidence" as const,
    season,
    throughWeek,
    retrievedAt: source.retrievedAt,
    teamCount: teams.size,
    recordCount: records.length,
    missingCategories,
    records,

    intelligence:
      summarizeDefenseIntelligence(source.records),

    allTeamsRepresented:
      teams.size === 32,

    pointsAllowedVerified: false,

    extraPointReturnsVerified: false,

    touchdownClassificationVerified: false,

    scoringComplete: false,

    valuationEnabled: false,

    officialRulingsEnabled: false,
  };
}
