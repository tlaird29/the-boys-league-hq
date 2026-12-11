import type {
  DefensePlay,
} from "./blti-defense-play-by-play";

export function classifyDefenseEvents(
  plays: readonly DefensePlay[]
) {
  const events: {
    gameId: string;
    playId: string;
    week: number;
    team: string;
    category:
      | "defensive-touchdown"
      | "special-teams-touchdown"
      | "defensive-conversion-candidate";
  }[] = [];

  const unresolved: string[] = [];
  const seen = new Set<string>();

  const specialTeamsTypes = new Set([
    "kickoff",
    "punt",
    "field_goal",
    "extra_point",
  ]);

  for (const play of plays) {
    const key = `${play.gameId}:${play.playId}`;

    if (seen.has(key)) {
      unresolved.push(key);
      continue;
    }

    seen.add(key);

    if (
      play.defensiveTwoPointConversion === true ||
      play.defensiveExtraPoint === true
    ) {
      if (!play.defenseTeam) {
        unresolved.push(key);
      } else {
        events.push({
          gameId: play.gameId,
          playId: play.playId,
          week: play.week,
          team: play.defenseTeam,
          category: "defensive-conversion-candidate",
        });
      }

      continue;
    }

    if (play.touchdown !== true) continue;

    if (
      !play.touchdownTeam ||
      !play.possessionTeam ||
      !play.defenseTeam
    ) {
      unresolved.push(key);
      continue;
    }

    if (
      play.touchdownTeam !== play.possessionTeam &&
      play.touchdownTeam !== play.defenseTeam
    ) {
      unresolved.push(key);
      continue;
    }

    if (specialTeamsTypes.has(play.playType)) {
      if (
        play.returnTouchdown === true ||
        (
          play.touchdownTeam === play.defenseTeam &&
          play.playType !== "extra_point"
        )
      ) {
        events.push({
          gameId: play.gameId,
          playId: play.playId,
          week: play.week,
          team: play.touchdownTeam,
          category: "special-teams-touchdown",
        });
      } else {
        unresolved.push(key);
      }

      continue;
    }

    if (play.touchdownTeam === play.defenseTeam) {
      if (
        play.returnTouchdown === true &&
        (
          play.interception === true ||
          play.fumbleLost === true
        )
      ) {
        events.push({
          gameId: play.gameId,
          playId: play.playId,
          week: play.week,
          team: play.touchdownTeam,
          category: "defensive-touchdown",
        });
      } else {
        unresolved.push(key);
      }
    }
  }

  return {
    events,
    unresolved,
    defensiveTouchdowns: events.filter(
      event =>
        event.category === "defensive-touchdown"
    ).length,
    specialTeamsTouchdowns: events.filter(
      event =>
        event.category === "special-teams-touchdown"
    ).length,
    defensiveConversionCandidates: events.filter(
      event =>
        event.category === "defensive-conversion-candidate"
    ).length,
    unresolvedCount: unresolved.length,

    pointsAllowedVerified: false,
    extraPointReturnsVerified: false,
    touchdownClassificationVerified: false,
    scoringComplete: false,
    officialRulingsEnabled: false,
  };
}
