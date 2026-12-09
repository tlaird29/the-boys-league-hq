
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export type NewsletterPlayoffStatus =
  | "in-contention"
  | "clinched"
  | "eliminated"
  | "bye-clinched"
  | "advanced"
  | "championship-bound"
  | "champion";

export type NewsletterStandingEntry = {
  managerId: string;
  rank: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  playoffStatus: NewsletterPlayoffStatus;
};

export type NewsletterStandingsSnapshot = {
  id: string;
  season: number;
  week: number;
  teamCount: number;
  playoffTeamCount: number;
  standings: readonly NewsletterStandingEntry[];
  coverageVerified: boolean;
  playoffRulesVerified: boolean;
  final: boolean;
  verified: boolean;
  revision: number;
};

const PLAYOFF_STATUSES:
  readonly NewsletterPlayoffStatus[] = [
    "in-contention",
    "clinched",
    "eliminated",
    "bye-clinched",
    "advanced",
    "championship-bound",
    "champion",
  ];

function validSnapshot(
  snapshot: NewsletterStandingsSnapshot
): boolean {

  if (
    !snapshot.id.trim() ||
    !Number.isInteger(snapshot.season) ||
    snapshot.season < 2020 ||
    !Number.isInteger(snapshot.week) ||
    snapshot.week < 1 ||
    snapshot.week > 18 ||
    !Number.isInteger(snapshot.teamCount) ||
    snapshot.teamCount < 2 ||
    !Number.isInteger(snapshot.playoffTeamCount) ||
    snapshot.playoffTeamCount < 2 ||
    snapshot.playoffTeamCount >
      snapshot.teamCount ||
    snapshot.standings.length !==
      snapshot.teamCount ||
    snapshot.coverageVerified !== true ||
    snapshot.playoffRulesVerified !== true ||
    snapshot.final !== true ||
    snapshot.verified !== true ||
    !Number.isSafeInteger(snapshot.revision) ||
    snapshot.revision < 1
  ) {
    return false;
  }

  const managers = new Set<string>();
  const ranks = new Set<number>();

  for (const entry of snapshot.standings) {

    if (
      !entry.managerId.trim() ||
      managers.has(entry.managerId) ||
      ranks.has(entry.rank) ||
      !Number.isInteger(entry.rank) ||
      entry.rank < 1 ||
      entry.rank > snapshot.teamCount ||
      !Number.isInteger(entry.wins) ||
      !Number.isInteger(entry.losses) ||
      !Number.isInteger(entry.ties) ||
      entry.wins < 0 ||
      entry.losses < 0 ||
      entry.ties < 0 ||
      entry.wins +
        entry.losses +
        entry.ties > snapshot.week ||
      !Number.isFinite(entry.pointsFor) ||
      !PLAYOFF_STATUSES.includes(
        entry.playoffStatus
      )
    ) {
      return false;
    }

    managers.add(entry.managerId);
    ranks.add(entry.rank);
  }

  return true;
}

function statusDescription(
  status: NewsletterPlayoffStatus
): string | null {

  switch (status) {

    case "clinched":
      return "clinched a playoff berth";

    case "eliminated":
      return "was eliminated from championship contention";

    case "bye-clinched":
      return "clinched a first-round playoff bye";

    case "advanced":
      return "advanced in the championship playoffs";

    case "championship-bound":
      return "secured a place in the championship";

    case "champion":
      return "won the league championship";

    default:
      return null;
  }
}

export function buildPlayoffStorylines(
  previous: NewsletterStandingsSnapshot,
  current: NewsletterStandingsSnapshot,
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  if (
    !validSnapshot(previous) ||
    !validSnapshot(current) ||
    previous.season !== current.season ||
    current.season !== context.season ||
    current.week !== context.week ||
    previous.week !== current.week - 1 ||
    previous.teamCount !== current.teamCount ||
    previous.playoffTeamCount !==
      current.playoffTeamCount
  ) {
    return [];
  }

  const previousManagers = new Set(
    previous.standings.map(
      entry => entry.managerId
    )
  );

  if (
    !current.standings.every(entry =>
      previousManagers.has(entry.managerId)
    )
  ) {
    return [];
  }

  const storylines: HistoricalStoryline[] = [];

  for (const entry of current.standings) {

    if (
      !isActiveManager(entry.managerId) ||
      !context.managerIds.includes(
        entry.managerId
      )
    ) {
      continue;
    }

    const before =
      previous.standings.find(
        candidate =>
          candidate.managerId ===
            entry.managerId
      );

    if (!before) {
      continue;
    }

    const evidence = {
      source: "verified-league-standings",
      recordId: current.id,
      revision: current.revision,
      verified: true,
    };

    const description =
      statusDescription(entry.playoffStatus);

    if (
      description &&
      before.playoffStatus !==
        entry.playoffStatus
    ) {

      const key =
        `playoff-status:${entry.managerId}:` +
        `${entry.playoffStatus}`;

      storylines.push({
        id:
          `${key}:${context.season}:` +
          `${context.week}`,
        category: "playoff-implications",
        managerIds: [entry.managerId],
        season: context.season,
        week: context.week,
        fact:
          `${entry.managerId} ${description} ` +
          `following Week ${context.week}, ` +
          `according to the verified ` +
          `league standings and playoff status.`,
        evidence,
        importance:
          entry.playoffStatus === "champion"
            ? 100
            : 95,
        storylineKey: key,
      });

      continue;
    }

    if (
      entry.playoffStatus !== "in-contention"
    ) {
      continue;
    }

    const wasInside =
      before.rank <=
        previous.playoffTeamCount;

    const isInside =
      entry.rank <=
        current.playoffTeamCount;

    if (wasInside !== isInside) {

      const key =
        `playoff-cutline:${entry.managerId}`;

      storylines.push({
        id:
          `${key}:${context.season}:` +
          `${context.week}`,
        category: "playoff-implications",
        managerIds: [entry.managerId],
        season: context.season,
        week: context.week,
        fact:
          `${entry.managerId} moved from ` +
          `rank ${before.rank} to rank ` +
          `${entry.rank}, crossing ` +
          `${isInside ? "into" : "out of"} ` +
          `the current playoff-position cutoff. ` +
          `This does not establish a clinch ` +
          `or mathematical elimination.`,
        evidence,
        importance: 82,
        storylineKey: key,
      });

    } else if (
      Math.abs(before.rank - entry.rank) >= 2
    ) {

      const key =
        `standings-movement:${entry.managerId}`;

      storylines.push({
        id:
          `${key}:${context.season}:` +
          `${context.week}`,
        category: "playoff-implications",
        managerIds: [entry.managerId],
        season: context.season,
        week: context.week,
        fact:
          `${entry.managerId} moved from ` +
          `rank ${before.rank} to rank ` +
          `${entry.rank} in the verified ` +
          `Week ${context.week} standings.`,
        evidence,
        importance: 70,
        storylineKey: key,
      });
    }
  }

  return storylines;
}
