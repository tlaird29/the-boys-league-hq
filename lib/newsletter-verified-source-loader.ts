import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getHistoricalAccessPolicy,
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

import type {
  NewsletterWeekEvidence,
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
  historicalSources?: NewsletterHistoricalSourceBundle;
  evidenceRecords?: NewsletterEvidenceRecord[];
};

const POSITIONS: Position[] = [
  "QB", "RB", "WR", "TE", "K", "DEF",
];

const SLOTS = new Set([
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
  return !!value &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function nonempty(
  value: unknown,
  max = 200
): value is string {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= max;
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
  return "sha256:" +
    createHash("sha256")
      .update(JSON.stringify(canonical(payload)))
      .digest("hex");
}

export function validateNewsletterSourcePayload(
  value: unknown,
  evidence: NewsletterWeekEvidence
): value is NewsletterSourcePayload {

  if (
    !object(value) ||
    !object(value.weekData) ||
    !Array.isArray(value.officialTeams) ||
    value.officialTeams.length !== 10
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
    data.matchups.length !== 5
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
      [...official.values()]
        .map(team => team.managerId)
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

    for (const team of [game.home, game.away]) {
      if (
        !object(team) ||
        !nonempty(team.id) ||
        !nonempty(team.name) ||
        !Array.isArray(team.players) ||
        team.players.length < 1 ||
        team.players.length > 40 ||
        seenTeams.has(team.id)
      ) {
        return false;
      }

      const expected = official.get(team.id);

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
          !SLOTS.has(player.slot) ||
          typeof player.points !== "number" ||
          !Number.isFinite(player.points) ||
          (
            player.projected !== null &&
            (
              typeof player.projected !== "number" ||
              !Number.isFinite(player.projected)
            )
          ) ||
          typeof player.starter !== "boolean" ||
          player.starter !== (player.slot !== "BN")
        ) {
          return false;
        }

        seenPlayers.add(player.id);

        if (player.starter) {
          score += player.points;
          starterCount += 1;
        }
      }

      if (
        starterCount === 0 ||
        Math.abs(score - expected.score) > 0.005
      ) {
        return false;
      }
    }
  }

  if (seenTeams.size !== 10) {
    return false;
  }

  if (
    value.historicalSources !== undefined &&
    (
      !object(value.historicalSources) ||
      !Array.isArray(value.historicalSources.games) ||
      !Array.isArray(value.historicalSources.currentGames)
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
    process.env.NEWSLETTER_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !authorization.processingAuthorized ||
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !policy.permissions.calculatedStatisticsRetention ||
    !reference
  ) {
    return null;
  }

  try {
    const { data, error } = await client
      .from("newsletter_week_evidence")
      .select(
        "season,week,scheduled_edition_date," +
        "source_reference,authorization_reference," +
        "source_verified,scoring_final,season_active," +
        "retrieved_at,source_payload"
      )
      .eq("season", evidence.year)
      .eq("week", evidence.week)
      .eq(
        "scheduled_edition_date",
        evidence.scheduledEditionDate
      )
      .eq("authorization_reference", reference)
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
        evidence
      ) ||
      JSON.stringify(payload).length > 500000 ||
      newsletterSourceReference(payload) !==
        data.source_reference
    ) {
      return null;
    }

    const managerIds = new Map(
      payload.officialTeams.map(team => [
        team.teamId,
        team.managerId,
      ])
    );

    const managerNames = new Map<string, string>(
      ACTIVE_MANAGERS.map(manager => [
        manager.id,
        manager.name,
      ])
    );

    const normalizedWeek: WeekData = {
      ...payload.weekData,

      matchups: payload.weekData.matchups.map(game => ({
        id: game.id,

        home: {
          ...game.home,
          manager: managerNames.get(
            managerIds.get(game.home.id)!
          )!,
        },

        away: {
          ...game.away,
          manager: managerNames.get(
            managerIds.get(game.away.id)!
          )!,
        },
      })),
    };

    const matchups: NewsletterMatchupContext[] =
      normalizedWeek.matchups.map(game => ({
        matchupId: game.id,
        season: evidence.year,
        week: evidence.week,
        managerIds: [
          managerIds.get(game.home.id)!,
          managerIds.get(game.away.id)!,
        ],
      }));

    const memory =
      await loadNewsletterEditorialMemory(
        client,
        evidence.year,
        evidence.week
      );

    if (
      memory.status !== "ready" ||
      !memory.memory
    ) {
      return null;
    }

    const registry =
      createNewsletterEvidenceRegistry(
        payload.evidenceRecords ?? []
      );

    if (registry.conflictCount > 0) {
      return null;
    }

    const analysis = analyzeWeek(normalizedWeek);

    const scores = payload.officialTeams
      .map(team => ({
        manager: managerNames.get(team.managerId)!,
        points: team.score,
      }));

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

      sourceReference: data.source_reference,

      articleInput: {
        historical: {
          mode: "production",
          permissions: policy.permissions,
          matchups,

          sources: payload.historicalSources ?? {
            games: [],
            currentGames: [],
            careerCoverageVerified: false,
            matchupCoverageVerified: false,
          },

          evidenceRegistry: registry,
          editorialMemory: memory.memory,
        },

        weeklyFacts: {
          ...matchupAnalysis,

          rosters: normalizedWeek.matchups,

          goat: scores.filter(
            team => team.points === maximum
          ),

          bum: scores.filter(
            team => team.points === minimum
          ),

          awardTiePolicy:
            "Report all tied highest or lowest scorers.",

          chronologyVerified: false,
        },

        entityNames: ACTIVE_MANAGERS.map(
          manager => manager.name
        ),
      },
    };

  } catch {
    return null;
  }
}