import "server-only";

import { createHash } from "node:crypto";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getHistoricalAccessPolicy,
  type HistoricalPermissions,
} from "./historical-access-policy";

import {
  ACTIVE_MANAGERS,
  validateManagerCoverage,
} from "./league-managers";

import {
  analyzeWeek,
  type WeekData,
  type Position,
} from "./matchup-analysis";

import {
  validateNewsletterWeekEvidence,
} from "./newsletter-week-evidence-reader";

import {
  loadNewsletterEditorialMemory,
} from "./newsletter-editorial-memory-store";

import type {
  NewsletterEditorialMemory,
} from "./newsletter-editorial-memory";

import {
  createNewsletterEvidenceRegistry,
  type NewsletterEvidenceRecord,
} from "./newsletter-evidence-registry";

import type {
  NewsletterHistoricalSourceBundle,
} from "./newsletter-historical-adapters";

import type {
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

import {
  validNewsletterWeek,
  type NewsletterWeekEvidence,
} from "./newsletter-forward-only";

import type {
  VerifiedNewsletterInput,
} from "./newsletter-generation-pipeline";

type OfficialTeamEvidence = {
  teamId: string;
  managerId: string;
  score: number;
};

export type NewsletterSourcePayload = {
  weekData: WeekData;
  officialTeams: OfficialTeamEvidence[];

  historicalSources?:
    NewsletterHistoricalSourceBundle;

  evidenceRecords?:
    NewsletterEvidenceRecord[];
};

export const NEWSLETTER_SOURCE_ACCURACY_POLICY =
  Object.freeze({
    version: "2.0.0",
    expectedManagers: 10,
    expectedMatchups: 5,
    maximumPayloadLength: 500000,
    maximumPlayersPerTeam: 40,
    maximumScoreDifference: 0.005,
    enforcePositionCompatibility: true,
    sharedWeeklyAwards: true,
    chronologyInferred: false,
    productionAuthorizationRequired: true,
    historicalBackfillEnabled: false,
  });

const POSITIONS: readonly Position[] = [
  "QB",
  "RB",
  "WR",
  "TE",
  "K",
  "DEF",
];

const SLOTS = new Set<string>([
  ...POSITIONS,
  "FLEX",
  "W/R/T",
  "SUPERFLEX",
  "Q/W/R/T",
  "BN",
]);

function object(
  value: unknown
): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function nonempty(
  value: unknown,
  max = 200
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= max
  );
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }

  if (object(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [
          key,
          canonical(value[key]),
        ])
    );
  }

  return value;
}

export function newsletterSourceReference(
  payload: NewsletterSourcePayload
): string {
  return (
    "sha256:" +
    createHash("sha256")
      .update(
        JSON.stringify(
          canonical(payload)
        )
      )
      .digest("hex")
  );
}

export function newsletterSlotCompatible(
  position: Position,
  slot: string,
  starter: boolean
): boolean {
  if (
    !POSITIONS.includes(position) ||
    !SLOTS.has(slot)
  ) {
    return false;
  }

  if (slot === "BN") {
    return starter === false;
  }

  if (!starter) {
    return false;
  }

  if (
    slot === "FLEX" ||
    slot === "W/R/T"
  ) {
    return [
      "RB",
      "WR",
      "TE",
    ].includes(position);
  }

  if (
    slot === "SUPERFLEX" ||
    slot === "Q/W/R/T"
  ) {
    return [
      "QB",
      "RB",
      "WR",
      "TE",
    ].includes(position);
  }

  return position === slot;
}

export function validateNewsletterSourcePayload(
  value: unknown,
  evidence: NewsletterWeekEvidence
): value is NewsletterSourcePayload {
  if (
    !validNewsletterWeek(evidence) ||
    evidence.sourceVerified !== true ||
    evidence.scoringFinal !== true ||
    evidence.seasonActive !== true ||
    !object(value) ||
    !object(value.weekData) ||
    !Array.isArray(value.officialTeams) ||
    value.officialTeams.length !==
      NEWSLETTER_SOURCE_ACCURACY_POLICY
        .expectedManagers
  ) {
    return false;
  }

  const data = value.weekData;

  if (
    data.source !== "yahoo" ||
    data.scoringFinal !== true ||
    data.season !== evidence.year ||
    data.week !== evidence.week ||
    !Array.isArray(data.matchups) ||
    data.matchups.length !==
      NEWSLETTER_SOURCE_ACCURACY_POLICY
        .expectedMatchups
  ) {
    return false;
  }

  const official = new Map<
    string,
    OfficialTeamEvidence
  >();

  for (const team of value.officialTeams) {
    if (
      !object(team) ||
      !nonempty(team.teamId) ||
      !nonempty(team.managerId) ||
      typeof team.score !== "number" ||
      !Number.isFinite(team.score) ||
      official.has(team.teamId)
    ) {
      return false;
    }

    official.set(team.teamId, {
      teamId: team.teamId,
      managerId: team.managerId,
      score: team.score,
    });
  }

  if (
    !validateManagerCoverage(
      [...official.values()].map(
        team => team.managerId
      )
    ).valid
  ) {
    return false;
  }

  const seenTeams = new Set<string>();
  const seenGames = new Set<string>();
  const seenPlayers = new Set<string>();

  for (const game of data.matchups) {
    if (
      !object(game) ||
      !nonempty(game.id) ||
      seenGames.has(game.id)
    ) {
      return false;
    }

    seenGames.add(game.id);

    for (const team of [
      game.home,
      game.away,
    ]) {
      if (
        !object(team) ||
        !nonempty(team.id) ||
        !nonempty(team.name) ||
        !Array.isArray(team.players) ||
        team.players.length < 1 ||
        team.players.length >
          NEWSLETTER_SOURCE_ACCURACY_POLICY
            .maximumPlayersPerTeam ||
        seenTeams.has(team.id)
      ) {
        return false;
      }

      const expected =
        official.get(team.id);

      if (!expected) {
        return false;
      }

      seenTeams.add(team.id);

      let score = 0;
      let starterCount = 0;

      for (const player of team.players) {
        if (
          !object(player) ||
          !nonempty(player.id) ||
          seenPlayers.has(player.id) ||
          !nonempty(player.name) ||
          !POSITIONS.includes(
            player.position as Position
          ) ||
          typeof player.slot !== "string" ||
          typeof player.points !== "number" ||
          !Number.isFinite(player.points) ||
          (
            player.projected !== null &&
            (
              typeof player.projected !==
                "number" ||
              !Number.isFinite(
                player.projected
              )
            )
          ) ||
          typeof player.starter !== "boolean" ||
          !newsletterSlotCompatible(
            player.position as Position,
            player.slot,
            player.starter
          )
        ) {
          return false;
        }

        seenPlayers.add(player.id);

        if (player.starter) {
          score += player.points;
          starterCount++;
        }
      }

      if (
        starterCount === 0 ||
        !Number.isFinite(score) ||
        Math.abs(
          score - expected.score
        ) >
          NEWSLETTER_SOURCE_ACCURACY_POLICY
            .maximumScoreDifference
      ) {
        return false;
      }
    }
  }

  if (
    seenTeams.size !==
      NEWSLETTER_SOURCE_ACCURACY_POLICY
        .expectedManagers
  ) {
    return false;
  }

  if (
    value.historicalSources !== undefined &&
    (
      !object(value.historicalSources) ||
      !Array.isArray(
        value.historicalSources.games
      ) ||
      !Array.isArray(
        value.historicalSources.currentGames
      )
    )
  ) {
    return false;
  }

  if (
    value.evidenceRecords !== undefined &&
    !Array.isArray(value.evidenceRecords)
  ) {
    return false;
  }

  return true;
}

type NewsletterSourceAssembly = {
  payload: unknown;
  sourceReference: string;
  evidence: NewsletterWeekEvidence;

  mode: "fictional" | "production";

  permissions: HistoricalPermissions;
  editorialMemory: NewsletterEditorialMemory;
};

export function buildNewsletterSourceInput(
  input: NewsletterSourceAssembly
): VerifiedNewsletterInput | null {
  try {
    const {
      payload,
      evidence,
      sourceReference,
    } = input;

    if (
      input.mode !== "fictional" &&
      input.mode !== "production"
    ) {
      return null;
    }

    if (input.mode === "production") {
      const actualPolicy =
        getHistoricalAccessPolicy();

      const actualAuthorization =
        getNewsletterAuthorization();

      if (
        !actualAuthorization.processingAuthorized ||
        !actualAuthorization.deliveryAuthorized ||
        !actualAuthorization.verifiedDraftIntegration ||
        !actualPolicy.permissions
          .calculatedStatisticsRetention
      ) {
        return null;
      }
    }

    if (
      !validateNewsletterSourcePayload(
        payload,
        evidence
      ) ||
      !/^sha256:[a-f0-9]{64}$/.test(
        sourceReference
      ) ||
      JSON.stringify(payload).length >
        NEWSLETTER_SOURCE_ACCURACY_POLICY
          .maximumPayloadLength ||
      newsletterSourceReference(payload) !==
        sourceReference
    ) {
      return null;
    }

    const managerIds = new Map(
      payload.officialTeams.map(
        team => [
          team.teamId,
          team.managerId,
        ]
      )
    );

    const managerNames =
      new Map<string, string>(
        ACTIVE_MANAGERS.map(
          manager => [
            manager.id,
            manager.name,
          ]
        )
      );

    function normalizeManager(
      teamId: string
    ): string {
      const managerId =
        managerIds.get(teamId);

      const name =
        managerId
          ? managerNames.get(managerId)
          : undefined;

      if (!name) {
        throw new Error(
          "Unverified manager identity."
        );
      }

      return name;
    }

    const normalizedWeek: WeekData = {
      ...payload.weekData,

      matchups:
        payload.weekData.matchups.map(
          game => ({
            id: game.id,

            home: {
              ...game.home,

              manager:
                normalizeManager(
                  game.home.id
                ),

              players:
                game.home.players.map(
                  player => ({ ...player })
                ),
            },

            away: {
              ...game.away,

              manager:
                normalizeManager(
                  game.away.id
                ),

              players:
                game.away.players.map(
                  player => ({ ...player })
                ),
            },
          })
        ),
    };

    const matchups:
      NewsletterMatchupContext[] =
        normalizedWeek.matchups.map(
          game => ({
            matchupId: game.id,
            season: evidence.year,
            week: evidence.week,

            managerIds: [
              managerIds.get(game.home.id)!,
              managerIds.get(game.away.id)!,
            ],
          })
        );

    const registry =
      createNewsletterEvidenceRegistry(
        payload.evidenceRecords ?? []
      );

    if (registry.conflictCount > 0) {
      return null;
    }

    const analysis =
      analyzeWeek(normalizedWeek);

    const scores =
      payload.officialTeams.map(
        team => ({
          manager:
            normalizeManager(team.teamId),

          points: team.score,
        })
      );

    const maximum = Math.max(
      ...scores.map(team => team.points)
    );

    const minimum = Math.min(
      ...scores.map(team => team.points)
    );

    const {
      goat: _goat,
      bum: _bum,
      ...matchupAnalysis
    } = analysis;

    return {
      year: evidence.year,
      week: evidence.week,
      sourceReference,

      articleInput: {
        historical: {
          mode: input.mode,

          permissions:
            input.mode === "production"
              ? getHistoricalAccessPolicy()
                  .permissions
              : input.permissions,

          matchups,

          sources:
            payload.historicalSources ?? {
              games: [],
              currentGames: [],
              careerCoverageVerified: false,
              matchupCoverageVerified: false,
            },

          evidenceRegistry: registry,

          editorialMemory:
            input.editorialMemory,
        },

        weeklyFacts: {
          ...matchupAnalysis,

          rosters:
            normalizedWeek.matchups,

          goat:
            scores.filter(
              team =>
                team.points === maximum
            ),

          bum:
            scores.filter(
              team =>
                team.points === minimum
            ),

          awardTiePolicy:
            "Report all tied highest or lowest scorers.",

          chronologyVerified: false,
        },

        entityNames:
          ACTIVE_MANAGERS.map(
            manager => manager.name
          ),
      },
    };

  } catch {
    return null;
  }
}

export async function loadVerifiedNewsletterInput(
  client: SupabaseClient,
  evidence: NewsletterWeekEvidence,
  now = new Date()
): Promise<VerifiedNewsletterInput | null> {
  const authorization =
    getNewsletterAuthorization();

  const policy =
    getHistoricalAccessPolicy();

  const reference =
    process.env
      .NEWSLETTER_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !authorization.processingAuthorized ||
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !policy.permissions
      .calculatedStatisticsRetention ||
    !reference
  ) {
    return null;
  }

  try {
    const { data, error } =
      await client
        .from("newsletter_week_evidence")
        .select(
          "season,week,scheduled_edition_date,source_reference,authorization_reference,source_verified,scoring_final,season_active,retrieved_at,source_payload"
        )
        .eq("season", evidence.year)
        .eq("week", evidence.week)
        .eq(
          "scheduled_edition_date",
          evidence.scheduledEditionDate
        )
        .eq(
          "authorization_reference",
          reference
        )
        .maybeSingle();

    if (error || !data) {
      return null;
    }

    const verified =
      validateNewsletterWeekEvidence(
        data,
        reference,
        now
      );

    if (
      !verified ||
      verified.year !== evidence.year ||
      verified.week !== evidence.week ||
      verified.scheduledEditionDate !==
        evidence.scheduledEditionDate
    ) {
      return null;
    }

    const payload: unknown =
      data.source_payload;

    if (
      !validateNewsletterSourcePayload(
        payload,
        verified
      ) ||
      JSON.stringify(payload).length >
        NEWSLETTER_SOURCE_ACCURACY_POLICY
          .maximumPayloadLength ||
      newsletterSourceReference(payload) !==
        data.source_reference
    ) {
      return null;
    }

    const memory =
      await loadNewsletterEditorialMemory(
        client,
        verified.year,
        verified.week
      );

    if (
      memory.status !== "ready" ||
      !memory.memory
    ) {
      return null;
    }

    return buildNewsletterSourceInput({
      payload,

      sourceReference:
        data.source_reference,

      evidence: verified,

      mode: "production",

      permissions:
        policy.permissions,

      editorialMemory:
        memory.memory,
    });

  } catch {
    return null;
  }
}