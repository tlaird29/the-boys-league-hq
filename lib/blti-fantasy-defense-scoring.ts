import type { DefensePlay } from "./blti-defense-play-by-play";
import type { NflScheduleGame } from "./blti-nfl-completed-week";
import { normalizeDefenseTeam } from "./blti-defense-reconciliation";

export type DefenseScoringPolicy = {
  excludeOpponentDefensiveTouchdowns: boolean;
  excludeOpponentSafeties: boolean;
  excludeOpponentDefensiveConversions: boolean;
  policyVerified: boolean;
};

export function calculateFantasyDefenseScoring(
  games: readonly NflScheduleGame[],
  plays: readonly DefensePlay[],
  season: number,
  throughWeek: number,
  policy: DefenseScoringPolicy
) {
  const expected = games.filter(
    game =>
      game.season === season &&
      game.gameType === "REG" &&
      game.week >= 1 &&
      game.week <= throughWeek
  );

  const records: {
    gameId: string;
    week: number;
    team: string;
    pointsAllowed: number | null;
    defensiveTouchdowns: number;
    specialTeamsTouchdowns: number;
    defensiveConversions: number;
    verified: boolean;
  }[] = [];

  const issues: string[] = [];

  for (const game of expected) {
    const home = normalizeDefenseTeam(game.homeTeam);
    const away = normalizeDefenseTeam(game.awayTeam);

    const totals = new Map(
      [home, away].map(team => [
        team,
        {
          pointsAllowed: 0,
          defensiveTouchdowns: 0,
          specialTeamsTouchdowns: 0,
          defensiveConversions: 0,
        },
      ])
    );

    const rows = plays
      .filter(play => play.gameId === game.gameId)
      .sort((a, b) => Number(a.playId) - Number(b.playId));

    let previousHome = 0;
    let previousAway = 0;
    let valid = rows.length > 0;

    for (const play of rows) {
      if (
        typeof play.homeScore !== "number" ||
        typeof play.awayScore !== "number"
      ) continue;

      const homeDelta = play.homeScore - previousHome;
      const awayDelta = play.awayScore - previousAway;

      previousHome = play.homeScore;
      previousAway = play.awayScore;

      if (!homeDelta && !awayDelta) continue;

      if (
        homeDelta < 0 ||
        awayDelta < 0 ||
        (homeDelta > 0 && awayDelta > 0)
      ) {
        valid = false;
        issues.push(`${game.gameId}:${play.playId}:score-change`);
        continue;
      }

      const scoringTeam = homeDelta > 0 ? home : away;
      const opponent = scoringTeam === home ? away : home;
      const points = Math.max(homeDelta, awayDelta);

      const scorer = totals.get(scoringTeam)!;
      const receiver = totals.get(opponent)!;

      const defense = normalizeDefenseTeam(play.defenseTeam);
      const possession = normalizeDefenseTeam(play.possessionTeam);

      const specialTeams = [
        "punt",
        "kickoff",
        "field_goal",
      ].includes(play.playType);

      let excluded = false;

      if (
        points === 6 &&
        play.touchdown === true &&
        specialTeams &&
        (
          play.returnTouchdown === true ||
          scoringTeam === defense
        )
      ) {
        scorer.specialTeamsTouchdowns++;
      } else if (
        points === 6 &&
        play.touchdown === true &&
        scoringTeam === defense &&
        scoringTeam !== possession &&
        (
          play.interception === true ||
          play.fumbleLost === true
        )
      ) {
        scorer.defensiveTouchdowns++;
        excluded = policy.excludeOpponentDefensiveTouchdowns;
      } else if (
        points === 2 &&
        (
          play.defensiveTwoPointConversion === true ||
          play.defensiveExtraPoint === true
        ) &&
        scoringTeam === defense
      ) {
        scorer.defensiveConversions++;
        excluded = policy.excludeOpponentDefensiveConversions;
      } else if (
        points === 2 &&
        play.safety === true
      ) {
        excluded = policy.excludeOpponentSafeties;
      } else if (
        (points === 6 &&
          play.touchdown === true &&
          scoringTeam === possession) ||
        (points === 3 &&
          play.fieldGoalResult === "made") ||
        (points === 1 &&
          play.extraPointResult === "good") ||
        (points === 2 &&
          play.twoPointResult === "success")
      ) {
        // Recognized offensive or kicking score.
      } else {
        valid = false;
        issues.push(`${game.gameId}:${play.playId}:unclassified`);
      }

      if (!excluded) {
        receiver.pointsAllowed += points;
      }
    }

    if (
      previousHome !== game.homeScore ||
      previousAway !== game.awayScore ||
      game.homeScore === null ||
      game.awayScore === null
    ) {
      valid = false;
      issues.push(`${game.gameId}:final-score-mismatch`);
    }

    for (const [team, total] of totals) {
      records.push({
        gameId: game.gameId,
        week: game.week,
        team,
        ...total,
        pointsAllowed:
          valid && policy.policyVerified
            ? total.pointsAllowed
            : null,
        verified: valid && policy.policyVerified,
      });
    }
  }

  return {
    records,
    issues,
    expectedGameCount: expected.length,
    pointsAllowedVerified:
      expected.length > 0 &&
      issues.length === 0 &&
      records.length === expected.length * 2 &&
      records.every(record => record.verified),
    officialRulingsEnabled: false,
  };
}
