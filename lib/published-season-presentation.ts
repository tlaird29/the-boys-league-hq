import {
  validateTrophyEdition,
  type WeeklyTrophyEdition,
  type TrophyManager,
  type TrophyWeek,
  type WeeklyTrophy,
} from "./weekly-trophy-collection";

import {
  validateManagerSuperlativeEdition,
  type ManagerSuperlativeEdition,
} from "./manager-superlative-collection";

import {
  validatePlayerSuperlativeEdition,
  type PlayerSuperlativeEdition,
} from "./player-superlative-collection";

import {
  SEASON_AWARD_DEFINITIONS,
  type SeasonAward,
  type AwardRecipient,
} from "./season-award-types";

import {
  isActiveManager,
} from "./league-managers";

import type {
  ManagerSuperlative,
} from "./manager-season-superlatives";

import type {
  PlayerSuperlative,
} from "./player-season-superlatives";

import type {
  SeasonSummary,
} from "../app/components/season-overview";

import type {
  SeasonStandingRow,
} from "../app/components/season-standings";

type RecordStatistics = {
  games: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
};

type ArchiveManager =
  TrophyManager & {
    finalRank: number;
    championshipWinner: boolean;
    playoffParticipant: boolean;

    regularSeason: RecordStatistics;
    playoffs: RecordStatistics;
    combined: RecordStatistics;
  };

type ArchiveAward = {
  awardId: string;
  name: string;
  group: string;
  method: string;
  status: string;
};

type ArchiveAwardRecipient = {
  awardId: string;
  managerId: string;
  managerName: string;
  teamName: string;
  playerName: string | null;
  value: number | null;
  unit: string | null;
  week: number | null;
};

type ArchiveSuperlative =
  (
    | ManagerSuperlative
    | PlayerSuperlative
  ) & {
    category: string;
  };

type PublishedArchive = {
  season: number;
  revision: number;
  schemaVersion: string;
  publishedAt: string;

  startWeek: number;

  regularSeasonEndWeek: number;

  championshipWeek: number;

  participantCount: number;

  regularSeasonMatchups: number;

  playoffMatchups: number;

  totalMatchups: number;

  managers: ArchiveManager[];

  weeks: TrophyWeek[];

  weeklyTrophies: WeeklyTrophy[];

  awards: ArchiveAward[];

  awardRecipients: ArchiveAwardRecipient[];

  superlatives: ArchiveSuperlative[];
};

export type PublishedSeasonPresentation = {
  season: number;

  revision: number;

  publishedAt: string;

  summary: SeasonSummary;

  standings: SeasonStandingRow[];

  awards: SeasonAward[];

  weeklyEdition: WeeklyTrophyEdition;

  managerEdition: ManagerSuperlativeEdition;

  playerEdition: PlayerSuperlativeEdition;
};

function requireCondition(
  condition: boolean,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function nonempty(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function count(value: unknown): boolean {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function finite(value: unknown): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function validStatistics(
  value: RecordStatistics
): boolean {
  return (
    !!value &&
    count(value.games) &&
    count(value.wins) &&
    count(value.losses) &&
    count(value.ties) &&
    value.games ===
      value.wins +
      value.losses +
      value.ties &&
    finite(value.pointsFor) &&
    finite(value.pointsAgainst)
  );
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function toAwardRecipient(
  row: ArchiveAwardRecipient
): AwardRecipient {
  return {
    managerId: row.managerId,
    managerName: row.managerName,
    teamName: row.teamName,

    ...(row.playerName !== null
      ? { playerName: row.playerName }
      : {}),

    ...(row.value !== null
      ? { value: row.value }
      : {}),

    ...(row.unit !== null
      ? { unit: row.unit }
      : {}),

    ...(row.week !== null
      ? { week: row.week }
      : {}),

    // Internal review evidence is not present
    // in the authorized public archive projection.

    evidence: "",
  };
}

export function adaptPublishedSeasonArchive(
  value: unknown,
  requestedSeason: number
): PublishedSeasonPresentation | null {
  try {

    requireCondition(
      !!value &&
      typeof value === "object" &&
      !Array.isArray(value),

      "Missing published archive."
    );

    const archive =
      value as PublishedArchive;

    requireCondition(
      Number.isInteger(requestedSeason) &&
      requestedSeason >= 2020 &&
      requestedSeason <= 2100 &&
      archive.season === requestedSeason &&
      archive.schemaVersion === "1.0.0" &&
      Number.isSafeInteger(archive.revision) &&
      archive.revision >= 1 &&
      nonempty(archive.publishedAt) &&
      Number.isFinite(
        Date.parse(archive.publishedAt)
      ) &&
      Date.parse(archive.publishedAt) <=
        Date.now(),

      "Invalid published archive identity."
    );

    requireCondition(
      Array.isArray(archive.managers) &&
      Array.isArray(archive.weeks) &&
      Array.isArray(archive.weeklyTrophies) &&
      Array.isArray(archive.awards) &&
      Array.isArray(archive.awardRecipients) &&
      Array.isArray(archive.superlatives),

      "Incomplete archive collections."
    );

    const regularWeeks =
      archive.regularSeasonEndWeek -
      archive.startWeek + 1;

    requireCondition(
      Number.isInteger(archive.startWeek) &&
      archive.startWeek >= 1 &&
      Number.isInteger(
        archive.regularSeasonEndWeek
      ) &&
      regularWeeks > 0 &&
      archive.championshipWeek ===
        archive.regularSeasonEndWeek + 3 &&
      archive.championshipWeek <=
        (
          requestedSeason === 2020
            ? 17
            : 18
        ),

      "Invalid season calendar."
    );

    requireCondition(
      archive.participantCount ===
        archive.managers.length &&
      archive.participantCount >= 8 &&
      archive.participantCount % 2 === 0 &&
      archive.regularSeasonMatchups ===
        regularWeeks *
          archive.participantCount / 2 &&
      archive.playoffMatchups === 7 &&
      archive.totalMatchups ===
        archive.regularSeasonMatchups +
          archive.playoffMatchups,

      "Invalid archive matchup coverage."
    );

    const managers =
      new Map<string, ArchiveManager>();

    const ranks =
      new Set<number>();

    for (const manager of archive.managers) {

      requireCondition(
        nonempty(manager.managerId) &&
        nonempty(manager.managerName) &&
        nonempty(manager.teamName) &&
        !managers.has(manager.managerId) &&
        Number.isInteger(manager.finalRank) &&
        manager.finalRank >= 1 &&
        manager.finalRank <=
          archive.participantCount &&
        !ranks.has(manager.finalRank) &&
        typeof manager.playoffParticipant ===
          "boolean" &&
        manager.championshipWinner ===
          (manager.finalRank === 1),

        "Invalid historical manager identity."
      );

      requireCondition(
        validStatistics(manager.regularSeason) &&
        validStatistics(manager.playoffs) &&
        validStatistics(manager.combined) &&
        manager.regularSeason.games ===
          regularWeeks &&
        manager.combined.games ===
          manager.regularSeason.games +
          manager.playoffs.games &&
        manager.combined.wins ===
          manager.regularSeason.wins +
          manager.playoffs.wins &&
        manager.combined.losses ===
          manager.regularSeason.losses +
          manager.playoffs.losses &&
        manager.combined.ties ===
          manager.regularSeason.ties +
          manager.playoffs.ties &&
        round(
          manager.regularSeason.pointsFor +
          manager.playoffs.pointsFor
        ) ===
          round(manager.combined.pointsFor) &&
        round(
          manager.regularSeason.pointsAgainst +
          manager.playoffs.pointsAgainst
        ) ===
          round(manager.combined.pointsAgainst),

        "Manager statistics do not reconcile."
      );

      managers.set(
        manager.managerId,
        manager
      );

      ranks.add(manager.finalRank);
    }

    requireCondition(
      archive.managers.filter(
        manager => manager.playoffParticipant
      ).length === 8 &&
      archive.managers.reduce(
        (sum, manager) =>
          sum + manager.playoffs.games,
        0
      ) === 14 &&
      archive.managers.reduce(
        (sum, manager) =>
          sum + manager.combined.games,
        0
      ) === archive.totalMatchups * 2,

      "Incomplete playoff statistics."
    );

    const common = {
      season: requestedSeason,
      seasonComplete: true,
      historicalCoverageVerified: true,
      publicationAuthorized: true,

      startWeek: archive.startWeek,

      regularSeasonEndWeek:
        archive.regularSeasonEndWeek,

      championshipWeek:
        archive.championshipWeek,
    };

    const weeklyEdition:
      WeeklyTrophyEdition = {
        ...common,

        managers: archive.managers.map(
          manager => ({
            managerId: manager.managerId,
            managerName: manager.managerName,
            teamName: manager.teamName,

            regularSeasonGoatTrophies:
              manager.regularSeasonGoatTrophies,

            regularSeasonBumTrophies:
              manager.regularSeasonBumTrophies,

            playoffGoatTrophies:
              manager.playoffGoatTrophies,

            playoffBumTrophies:
              manager.playoffBumTrophies,
          })
        ),

        weeks: archive.weeks,

        weeklyTrophies:
          archive.weeklyTrophies,
      };

    requireCondition(
      validateTrophyEdition(
        weeklyEdition
      ).valid,

      "Weekly trophies do not reconcile."
    );

    const collectionManagers =
      archive.managers.map(manager => ({
        managerId: manager.managerId,
        managerName: manager.managerName,
        teamName: manager.teamName,
      }));

    requireCondition(
      archive.superlatives.length === 22 &&
      archive.superlatives.every(
        item =>
          item.category === "manager" ||
          item.category === "player"
      ),

      "Incomplete superlative coverage."
    );

    const managerEdition:
      ManagerSuperlativeEdition = {
        ...common,

        managers: collectionManagers,

        superlatives:
          archive.superlatives.filter(
            item =>
              item.category === "manager"
          ) as ManagerSuperlative[],
      };

    const playerEdition:
      PlayerSuperlativeEdition = {
        ...common,

        playerCoverageVerified: true,

        managers: collectionManagers,

        superlatives:
          archive.superlatives.filter(
            item =>
              item.category === "player"
          ) as PlayerSuperlative[],
      };

    requireCondition(
      validateManagerSuperlativeEdition(
        managerEdition
      ).valid,

      "Manager superlatives failed validation."
    );

    requireCondition(
      validatePlayerSuperlativeEdition(
        playerEdition
      ).valid,

      "Player superlatives failed validation."
    );

    requireCondition(
      archive.awards.length ===
        SEASON_AWARD_DEFINITIONS.length,

      "Incomplete annual award coverage."
    );

    requireCondition(
      archive.awardRecipients.every(
        recipient =>
          SEASON_AWARD_DEFINITIONS.some(
            definition =>
              definition.id === recipient.awardId
          )
      ),

      "Unexpected annual award recipient."
    );

    const awards =
      SEASON_AWARD_DEFINITIONS.map(
        (definition): SeasonAward => {

          const matches =
            archive.awards.filter(
              award =>
                award.awardId === definition.id
            );

          requireCondition(
            matches.length === 1,

            "Missing or duplicate annual award."
          );

          const award = matches[0];

          requireCondition(
            award.name === definition.name &&
            award.group === definition.group &&
            award.method === definition.method &&
            award.status ===
              (
                definition.method === "automatic"
                  ? "calculated"
                  : "approved"
              ),

            "Unapproved or mismatched annual award."
          );

          const recipients =
            archive.awardRecipients.filter(
              recipient =>
                recipient.awardId ===
                  definition.id
            );

          requireCondition(
            recipients.length > 0,

            "Annual award recipient missing."
          );

          const identities =
            new Set<string>();

          for (const recipient of recipients) {

            const manager =
              managers.get(recipient.managerId);

            const identity =
              JSON.stringify([
                recipient.managerId,
                recipient.playerName,
              ]);

            requireCondition(
              !!manager &&
              manager.managerName ===
                recipient.managerName &&
              nonempty(recipient.teamName) &&
              !identities.has(identity) &&
              (
                recipient.playerName === null ||
                nonempty(recipient.playerName)
              ) &&
              (
                recipient.value === null ||
                finite(recipient.value)
              ) &&
              (
                recipient.unit === null ||
                nonempty(recipient.unit)
              ) &&
              (
                recipient.week === null ||
                (
                  Number.isInteger(recipient.week) &&
                  recipient.week >= archive.startWeek &&
                  recipient.week <=
                    archive.championshipWeek
                )
              ),

              "Invalid annual award recipient."
            );

            identities.add(identity);
          }

          return {
            ...definition,
            season: requestedSeason,

            status:
              definition.method === "automatic"
                ? "calculated"
                : "approved",

            recipients:
              recipients.map(toAwardRecipient),

            explanation:
              definition.method === "automatic"
                ? "Calculated from verified season results."
                : "Approved by the commissioner.",
          };
        }
      );

    const champion =
      archive.managers.find(
        manager => manager.finalRank === 1
      );

    const runnerUp =
      archive.managers.find(
        manager => manager.finalRank === 2
      );

    requireCondition(
      !!champion &&
      !!runnerUp &&
      champion.playoffParticipant &&
      runnerUp.playoffParticipant,

      "Championship standings incomplete."
    );

    const championAward =
      awards.find(
        award => award.id === "champion"
      );

    requireCondition(
      championAward?.recipients.length === 1 &&
      championAward.recipients[0].managerId ===
        champion.managerId,

      "Championship award mismatch."
    );

    const highestRegularSeasonPoints =
      Math.max(
        ...archive.managers.map(
          manager => manager.regularSeason.pointsFor
        )
      );

    const highestScoringTeams =
      archive.managers
        .filter(
          manager =>
            manager.regularSeason.pointsFor ===
              highestRegularSeasonPoints
        )
        .map(
          manager => manager.teamName
        );

    const standings:
      SeasonStandingRow[] =
        archive.managers.map(manager => ({
          managerId: manager.managerId,
          managerName: manager.managerName,
          teamName: manager.teamName,

          // The archive does not contain the original
          // regular-season seed. Never derive it from
          // final placement or approximate tiebreakers.

          regularSeasonRank: null,

          finalRank: manager.finalRank,

          wins: manager.regularSeason.wins,

          losses: manager.regularSeason.losses,

          ties: manager.regularSeason.ties,

          pointsFor:
            manager.regularSeason.pointsFor,

          pointsAgainst:
            manager.regularSeason.pointsAgainst,

          playoffQualified:
            manager.playoffParticipant,

          activeManager:
            isActiveManager(manager.managerId),
        }));

    const summary: SeasonSummary = {
      championName:
        champion.managerName,

      championTeamName:
        champion.teamName,

      runnerUpName:
        runnerUp.managerName,

      highestScoringTeam:
        highestScoringTeams.join(" / "),

      highestWeeklyScore:
        Math.max(
          ...archive.weeks.map(
            week => week.highestScore
          )
        ),

      officialMatchups:
        archive.totalMatchups,

      totalPoints:
        round(
          archive.managers.reduce(
            (sum, manager) =>
              sum + manager.combined.pointsFor,
            0
          )
        ),

      regularSeasonWeeks:
        regularWeeks,

      completed: true,
    };

    return {
      season: requestedSeason,

      revision: archive.revision,

      publishedAt: archive.publishedAt,

      summary,

      standings,

      awards,

      weeklyEdition,

      managerEdition,

      playerEdition,
    };

  } catch {
    // Missing or inconsistent data must not render
    // an apparently complete historical archive.

    return null;
  }
}