import { createHash } from "node:crypto";

import {
  calculateSeasonAwardStatistics,
} from "./season-award-statistics";

import {
  calculateManagerSeasonSuperlatives,
} from "./manager-season-superlatives";

import {
  calculatePlayerSeasonSuperlatives,
} from "./player-season-superlatives";

import {
  SEASON_AWARD_DEFINITIONS,
} from "./season-award-types";

import type {
  SeasonAwardsInput,
} from "./season-awards";

import type {
  PlayerWeekPerformance,
} from "./player-record-types";

export const SEASON_ARCHIVE_POLICY = {
  version: "1.0.1",
  schemaVersion: "1.0.0",

  minimumSeason: 2020,
  maximumSeason: 2100,

  expectedAnnualAwards: 14,
  expectedManagerSuperlatives: 12,
  expectedPlayerSuperlatives: 10,

  annualTrophiesRegularSeasonOnly: true,
  preserveHistoricalTeamNames: true,
  sharedTrophies: true,

  productionWritesEnabled: false,
  automaticPublicationEnabled: false,
} as const;

export type SeasonArchivePreparationInput = {
  seasonInput: SeasonAwardsInput;

  performances:
    readonly PlayerWeekPerformance[];

  playerCoverageVerified: boolean;

  sourceAccessAuthorized: boolean;

  retentionAuthorized: boolean;

  authorizationEvidence: string;
};

export function canonicalArchiveJson(
  value: unknown
): string {
  if (value === null) {
    return "null";
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(
        "Non-finite archive number."
      );
    }

    return JSON.stringify(value);
  }

  if (
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return (
      "[" +
      value.map(
        item => canonicalArchiveJson(item)
      ).join(",") +
      "]"
    );
  }

  if (
    typeof value === "object" &&
    value !== null
  ) {
    const record =
      value as Record<string, unknown>;

    return (
      "{" +
      Object.keys(record)
        .filter(
          key => record[key] !== undefined
        )
        .sort()
        .map(
          key =>
            JSON.stringify(key) +
            ":" +
            canonicalArchiveJson(record[key])
        )
        .join(",") +
      "}"
    );
  }

  throw new Error(
    "Unsupported archive value."
  );
}

export function fingerprintSeasonArchive(
  payload: unknown
) {
  return createHash("sha256")
    .update(
      canonicalArchiveJson(payload),
      "utf8"
    )
    .digest("hex");
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function requireCondition(
  condition: boolean,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function sameIds(
  a: readonly string[],
  b: readonly string[]
) {
  return (
    canonicalArchiveJson([...a].sort()) ===
    canonicalArchiveJson([...b].sort())
  );
}

export function prepareSeasonArchive(
  input: SeasonArchivePreparationInput
) {
  const season =
    input.seasonInput.season;

  const restrictions = {
    productionWritesEnabled: false,
    automaticPublicationEnabled: false,
    readyForPublication: false,
    yahooRequests: 0,
    aiRequests: 0,
    databaseWrites: 0,
    emailsSent: 0,
  } as const;

  try {
    requireCondition(
      Number.isInteger(season) &&
      season >=
        SEASON_ARCHIVE_POLICY.minimumSeason &&
      season <=
        SEASON_ARCHIVE_POLICY.maximumSeason,

      "Invalid archive season."
    );

    requireCondition(
      input.sourceAccessAuthorized === true,

      "Source access has not been authorized."
    );

    requireCondition(
      input.retentionAuthorized === true,

      "Historical retention has not been authorized."
    );

    requireCondition(
      typeof input.authorizationEvidence ===
        "string" &&
      input.authorizationEvidence.trim()
        .length > 0,

      "Authorization evidence is required."
    );

    requireCondition(
      input.playerCoverageVerified === true,

      "Player lineup coverage is not verified."
    );

    const statistics =
      calculateSeasonAwardStatistics(
        input.seasonInput
      );

    requireCondition(
      statistics.verified,

      statistics.issues.join("; ") ||
      "Season statistics are not verified."
    );

    const managerSuperlatives =
      calculateManagerSeasonSuperlatives(
        input.seasonInput
      );

    requireCondition(
      managerSuperlatives.verified,

      managerSuperlatives.issues.join("; ") ||
      "Manager superlatives are not verified."
    );

    const playerSuperlatives =
      calculatePlayerSeasonSuperlatives({
        seasonInput: input.seasonInput,

        performances: input.performances,

        playerCoverageVerified:
          input.playerCoverageVerified,
      });

    requireCondition(
      playerSuperlatives.verified,

      playerSuperlatives.issues.join("; ") ||
      "Player superlatives are not verified."
    );

    requireCondition(
      statistics.awards.length ===
        SEASON_ARCHIVE_POLICY
          .expectedAnnualAwards,

      "Annual award count is incorrect."
    );

    requireCondition(
      managerSuperlatives.superlatives.length ===
        SEASON_ARCHIVE_POLICY
          .expectedManagerSuperlatives,

      "Manager superlative count is incorrect."
    );

    requireCondition(
      playerSuperlatives.superlatives.length ===
        SEASON_ARCHIVE_POLICY
          .expectedPlayerSuperlatives,

      "Player superlative count is incorrect."
    );

    const managerIds =
      new Set(
        statistics.managers.map(
          manager => manager.managerId
        )
      );

    requireCondition(
      managerIds.size ===
        statistics.managers.length,

      "Duplicate archive manager."
    );

    const games =
      input.seasonInput.games.filter(
        game => game.season === season
      );

    const weeklyTrophies =
      statistics.weekly.flatMap(week => {
        const teams =
          games
            .filter(
              game => game.week === week.week
            )
            .flatMap(
              game => [game.a, game.b]
            );

        requireCondition(
          teams.length === week.teams,

          `Week ${week.week}: team count mismatch.`
        );

        const highest =
          Math.max(
            ...teams.map(
              team => round(team.points)
            )
          );

        const lowest =
          Math.min(
            ...teams.map(
              team => round(team.points)
            )
          );

        requireCondition(
          highest === week.highestScore &&
          lowest === week.lowestScore,

          `Week ${week.week}: score mismatch.`
        );

        const goatTeams =
          teams.filter(
            team =>
              round(team.points) === highest
          );

        const bumTeams =
          teams.filter(
            team =>
              round(team.points) === lowest
          );

        requireCondition(
          sameIds(
            goatTeams.map(
              team => team.managerId
            ),
            week.goatManagerIds
          ),

          `Week ${week.week}: GOAT mismatch.`
        );

        requireCondition(
          sameIds(
            bumTeams.map(
              team => team.managerId
            ),
            week.bumManagerIds
          ),

          `Week ${week.week}: BUM mismatch.`
        );

        return [
          ...goatTeams.map(team => ({
            week: week.week,

            trophy_type: "goat",

            manager_key: team.managerId,

            team_name: team.teamName,

            score: highest,
          })),

          ...bumTeams.map(team => ({
            week: week.week,

            trophy_type: "bum",

            manager_key: team.managerId,

            team_name: team.teamName,

            score: lowest,
          })),
        ];
      })
      .sort(
        (a, b) =>
          a.week - b.week ||
          a.trophy_type.localeCompare(
            b.trophy_type
          ) ||
          a.manager_key.localeCompare(
            b.manager_key
          )
      );

    const weeks =
      statistics.weekly.map(week => ({
        week: week.week,

        is_playoffs: week.isPlayoffs,

        team_count: week.teams,

        highest_score: week.highestScore,

        lowest_score: week.lowestScore,
      }));

    const weekPhases =
      new Map(
        weeks.map(
          week => [
            week.week,
            week.is_playoffs,
          ]
        )
      );

    function trophyCount(
      managerId: string,
      trophy: string,
      playoffs: boolean
    ) {
      return weeklyTrophies.filter(
        row =>
          row.manager_key === managerId &&
          row.trophy_type === trophy &&
          weekPhases.get(row.week) ===
            playoffs
      ).length;
    }

    const managers =
      statistics.managers.map(manager => {
        requireCondition(
          trophyCount(
            manager.managerId,
            "goat",
            false
          ) ===
            manager.regularSeasonGoatAwards &&

          trophyCount(
            manager.managerId,
            "bum",
            false
          ) ===
            manager.regularSeasonBumAwards &&

          trophyCount(
            manager.managerId,
            "goat",
            true
          ) ===
            manager.playoffGoatAwards &&

          trophyCount(
            manager.managerId,
            "bum",
            true
          ) ===
            manager.playoffBumAwards,

          "Manager trophy totals do not reconcile."
        );

        return {
          manager_key: manager.managerId,

          manager_name: manager.managerName,

          team_name: manager.teamName,

          final_rank: manager.finalRank,

          championship_winner:
            manager.championshipWinner,

          playoff_participant:
            manager.playoffParticipant,

          regular_season_statistics:
            manager.regularSeason,

          playoff_statistics:
            manager.playoffs,

          combined_statistics:
            manager.combined,

          regular_season_goat_trophies:
            manager.regularSeasonGoatAwards,

          regular_season_bum_trophies:
            manager.regularSeasonBumAwards,

          playoff_goat_trophies:
            manager.playoffGoatAwards,

          playoff_bum_trophies:
            manager.playoffBumAwards,
        };
      });

    requireCondition(
      sameIds(
        statistics.awards.map(
          award => award.id
        ),

        SEASON_AWARD_DEFINITIONS.map(
          definition => definition.id
        )
      ),

      "Annual award definitions do not reconcile."
    );

    for (const award of statistics.awards) {
      const definition =
        SEASON_AWARD_DEFINITIONS.find(
          row => row.id === award.id
        );

      requireCondition(
        Boolean(definition) &&
        award.method === definition?.method &&
        award.group === definition?.group,

        "Invalid annual award definition."
      );

      if (award.method === "automatic") {
        requireCondition(
          award.status === "calculated" &&
          award.recipients.length > 0,

          `Automatic award incomplete: ${award.id}`
        );
      } else {
        requireCondition(
          award.status === "awaiting-review" &&
          award.recipients.length === 0,

          `Unexpected review state: ${award.id}`
        );
      }

      for (const recipient of award.recipients) {
        requireCondition(
          managerIds.has(recipient.managerId),

          "Unknown annual award recipient."
        );

        if (recipient.week !== undefined &&
            recipient.week !== null) {
          requireCondition(
            Number.isInteger(recipient.week) &&
            weekPhases.has(recipient.week),

            `Invalid award recipient week: ${award.id}`
          );
        }
      }
    }

    for (
      const trophy
      of ["goat", "bum"] as const
    ) {
      const award =
        statistics.awards.find(
          row => row.id === `${trophy}-of-year`
        );

      requireCondition(
        award !== undefined,

        `Missing annual ${trophy} award.`
      );

      const counts =
        managers.map(manager => ({
          id: manager.manager_key,

          count:
            trophy === "goat"
              ? manager.regular_season_goat_trophies
              : manager.regular_season_bum_trophies,
        }));

      const maximum =
        Math.max(
          ...counts.map(row => row.count)
        );

      const expected =
        counts
          .filter(
            row => row.count === maximum
          )
          .map(row => row.id);

      requireCondition(
        sameIds(
          expected,

          award.recipients.map(
            row => row.managerId
          )
        ),

        `Annual ${trophy} winners do not reconcile.`
      );

      requireCondition(
        award.recipients.every(
          row =>
            row.value === maximum &&
            row.unit === "trophies" &&
            !row.playerName
        ),

        `Invalid annual ${trophy} trophy count.`
      );
    }

    const awards =
      statistics.awards.map(award => ({
        award_key: award.id,

        award_name: award.name,

        award_group: award.group,

        selection_method: award.method,

        status: award.status,

        explanation: award.explanation,
      }))
      .sort(
        (a, b) =>
          a.award_key.localeCompare(
            b.award_key
          )
      );

    // --------------------------------------------------
    // Award recipient identity
    //
    // Include the performance week so the same manager
    // can hold an identical record across multiple weeks.
    //
    // Season-wide awards without a specific performance
    // week retain a null week identifier.
    //
    // Never discard legitimate repeated performances.
    // --------------------------------------------------

    const awardRecipients =
      statistics.awards.flatMap(award =>
        award.recipients.map(recipient => ({
          award_key: award.id,

          recipient_key:
            fingerprintSeasonArchive({
              award: award.id,

              manager: recipient.managerId,

              player:
                recipient.playerName ?? null,

              week:
                recipient.week ?? null,
            }),

          manager_key:
            recipient.managerId,

          team_name:
            recipient.teamName,

          player_name:
            recipient.playerName ?? null,

          award_value:
            recipient.value ?? null,

          award_unit:
            recipient.unit ?? null,

          week:
            recipient.week ?? null,

          evidence:
            recipient.evidence,
        }))
      )
      .sort(
        (a, b) =>
          a.award_key.localeCompare(
            b.award_key
          ) ||
          a.recipient_key.localeCompare(
            b.recipient_key
          )
      );

    // --------------------------------------------------
    // Recipient uniqueness safeguards
    //
    // Detect genuine duplicate identities before
    // the payload reaches the database writer.
    // --------------------------------------------------

    const recipientIdentities =
      new Set<string>();

    for (const recipient of awardRecipients) {
      const identity =
        canonicalArchiveJson([
          recipient.award_key,
          recipient.recipient_key,
        ]);

      requireCondition(
        !recipientIdentities.has(identity),

        `Duplicate archive award recipient: ` +
        `${recipient.award_key}, ` +
        `${recipient.manager_key}, ` +
        `week ${recipient.week ?? "season"}.`
      );

      recipientIdentities.add(identity);
    }

    requireCondition(
      recipientIdentities.size ===
        awardRecipients.length,

      "Archive award recipient identities do not reconcile."
    );

    const expectedRecipientCount =
      statistics.awards.reduce(
        (total, award) =>
          total + award.recipients.length,
        0
      );

    requireCondition(
      awardRecipients.length ===
        expectedRecipientCount,

      "Archive award recipient count does not reconcile."
    );

    const superlatives = [
      ...managerSuperlatives.superlatives.map(
        row => ({
          category: "manager",

          superlative_key: row.id,

          superlative_name: row.name,

          description: row.description,

          unit: row.unit,

          scope: row.scope,

          status: row.status,

          winners: row.winners,
        })
      ),

      ...playerSuperlatives.superlatives.map(
        row => ({
          category: "player",

          superlative_key: row.id,

          superlative_name: row.name,

          description: row.description,

          unit: row.unit,

          scope: row.scope,

          status: row.status,

          winners: row.winners,
        })
      ),
    ].sort(
      (a, b) =>
        a.category.localeCompare(
          b.category
        ) ||
        a.superlative_key.localeCompare(
          b.superlative_key
        )
    );

    const champion =
      managers.find(
        manager =>
          manager.championship_winner
      );

    requireCondition(
      champion !== undefined,

      "Archive champion is missing."
    );

    const payload = {
      header: {
        season_year: season,

        schema_version:
          SEASON_ARCHIVE_POLICY.schemaVersion,

        status: "draft",

        season_complete: true,

        historical_coverage_verified: true,

        standings_verified: true,

        player_coverage_verified: true,

        source_access_authorized: true,

        retention_authorized: true,

        authorization_evidence:
          input.authorizationEvidence.trim(),

        commissioner_approved: false,

        start_week:
          input.seasonInput.startWeek,

        regular_season_end_week:
          input.seasonInput.regularSeasonEndWeek,

        championship_week:
          input.seasonInput.regularSeasonEndWeek + 3,

        participant_count:
          managers.length,

        regular_season_matchups:
          statistics.regularSeasonMatchups,

        playoff_matchups:
          statistics.playoffMatchups,

        total_matchups:
          statistics.totalMatchups,

        summary: {
          championManagerId:
            champion.manager_key,

          championTeamName:
            champion.team_name,

          annualAwardCount:
            awards.length,

          automaticAwardCount:
            awards.filter(
              row =>
                row.selection_method ===
                "automatic"
            ).length,

          pendingReviewCount:
            awards.filter(
              row =>
                row.status ===
                "awaiting-review"
            ).length,

          managerSuperlativeCount:
            managerSuperlatives
              .superlatives.length,

          playerSuperlativeCount:
            playerSuperlatives
              .superlatives.length,

          weeklyTrophyCount:
            weeklyTrophies.length,

          playerPerformancesCounted:
            playerSuperlatives
              .performancesCounted,
        },
      },

      managers,

      weeks,

      weeklyTrophies,

      awards,

      awardRecipients,

      superlatives,
    };

    const fingerprint =
      fingerprintSeasonArchive(payload);

    return {
      season,

      policyVersion:
        SEASON_ARCHIVE_POLICY.version,

      verified: true as const,

      status: "prepared" as const,

      issues: [] as string[],

      fingerprint,

      payload,

      ...restrictions,
    };

  } catch (error) {
    return {
      season,

      policyVersion:
        SEASON_ARCHIVE_POLICY.version,

      verified: false as const,

      status: "blocked" as const,

      issues: [
        error instanceof Error
          ? error.message
          : "Archive preparation failed.",
      ],

      fingerprint: null,

      payload: null,

      ...restrictions,
    };
  }
}

export type PreparedSeasonArchive =
  ReturnType<typeof prepareSeasonArchive>;

export type SeasonArchivePayload =
  NonNullable<
    PreparedSeasonArchive["payload"]
  >;