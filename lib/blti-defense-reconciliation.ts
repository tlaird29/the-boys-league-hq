import {
  loadBltiLiveDefenseEvidence,
} from "./blti-live-defense-evidence";

import {
  loadDefensePlayByPlay,
} from "./blti-defense-play-by-play";

import {
  classifyDefenseEvents,
} from "./blti-defense-event-classification";

export function normalizeDefenseTeam(team: string) {
  const aliases: Record<string, string> = {
    JAC: "JAX",
    LA: "LAR",
    STL: "LAR",
    OAK: "LV",
    SD: "LAC",
    WSH: "WAS",
  };

  const value = team.trim().toUpperCase();

  return aliases[value] ?? value;
}

export type WeeklyDefenseRecord = {
  team: string;
  week: number;
  defensiveTouchdowns: number | null;
  specialTeamsTouchdowns: number | null;
};

export function reconcileDefenseTouchdowns(
  records: readonly WeeklyDefenseRecord[],
  classification: ReturnType<typeof classifyDefenseEvents>
) {
  const counts = new Map<
    string,
    { defense: number; specialTeams: number }
  >();

  for (const event of classification.events) {
    const key =
      `${normalizeDefenseTeam(event.team)}:${event.week}`;

    const count = counts.get(key) ?? {
      defense: 0,
      specialTeams: 0,
    };

    if (event.category === "defensive-touchdown") {
      count.defense++;
    }

    if (event.category === "special-teams-touchdown") {
      count.specialTeams++;
    }

    counts.set(key, count);
  }

  const discrepancies: {
    team: string;
    week: number;
    expectedDefense: number | null;
    observedDefense: number;
    expectedSpecialTeams: number | null;
    observedSpecialTeams: number;
  }[] = [];

  const seen = new Set<string>();

  for (const record of records) {
    const key =
      `${normalizeDefenseTeam(record.team)}:${record.week}`;

    if (seen.has(key)) {
      throw new Error(`Duplicate defense record: ${key}`);
    }

    seen.add(key);

    const count = counts.get(key) ?? {
      defense: 0,
      specialTeams: 0,
    };

    if (
      record.defensiveTouchdowns === null ||
      record.specialTeamsTouchdowns === null ||
      record.defensiveTouchdowns !== count.defense ||
      record.specialTeamsTouchdowns !== count.specialTeams
    ) {
      discrepancies.push({
        team: record.team,
        week: record.week,
        expectedDefense: record.defensiveTouchdowns,
        observedDefense: count.defense,
        expectedSpecialTeams:
          record.specialTeamsTouchdowns,
        observedSpecialTeams: count.specialTeams,
      });
    }
  }

  const unmatchedEventKeys = [...counts.keys()].filter(
    key => !seen.has(key)
  );

  const reconciled =
    records.length > 0 &&
    discrepancies.length === 0 &&
    unmatchedEventKeys.length === 0 &&
    classification.unresolvedCount === 0;

  return {
    recordCount: records.length,
    matchedRecordCount:
      records.length - discrepancies.length,
    discrepancies,
    discrepancyCount: discrepancies.length,
    unmatchedEventKeys,
    unresolvedEvents: classification.unresolved,
    touchdownCountsReconciled: reconciled,

    // Final scoring still requires game coverage verification.
    touchdownClassificationVerified: false,
    pointsAllowedVerified: false,
    extraPointReturnsVerified: false,
    scoringComplete: false,
    officialRulingsEnabled: false,
  };
}

export async function loadDefenseReconciliation(
  season: number,
  throughWeek: number
) {
  const [weekly, playByPlay] = await Promise.all([
    loadBltiLiveDefenseEvidence(season, throughWeek),
    loadDefensePlayByPlay(season, throughWeek),
  ]);

  const classification = classifyDefenseEvents(
    playByPlay.plays
  );

  const reconciliation = reconcileDefenseTouchdowns(
    weekly.records,
    classification
  );

  const unresolved = new Set(classification.unresolved);

  const unresolvedPlays = playByPlay.plays.filter(
    play => unresolved.has(
      `${play.gameId}:${play.playId}`
    )
  );

  return {
    season,
    throughWeek,
    teamCount: weekly.teamCount,
    gameCount: playByPlay.gameCount,
    playCount: playByPlay.playCount,
    ...reconciliation,
    unresolvedPlays,
    defensiveConversionCandidates:
      classification.events.filter(
        event =>
          event.category ===
          "defensive-conversion-candidate"
      ),
    retrievedAt: new Date().toISOString(),
  };
}
