import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  evaluateForwardOnlyNewsletter,
  readNewsletterActivation,
  type NewsletterWeekEvidence,
} from "./newsletter-forward-only";

import {
  newsletterLocalDate,
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

import {
  validateNewsletterWeekEvidence,
} from "./newsletter-week-evidence-reader";

import {
  newsletterSourceReference,
  validateNewsletterSourcePayload,
  type NewsletterSourcePayload,
} from "./newsletter-verified-source-loader";

import {
  loadPublishedNewsletterHistory,
} from "./newsletter-published-history-service";

import {
  buildPublishedHistoryEvidence,
} from "./newsletter-published-history";

import {
  yahooAccessToken,
} from "./yahoo";

import {
  createYahooRequestSession,
} from "./yahoo-request";

import {
  discoverYahooLeague,
  getCandidateWeek,
  getFantasySeason,
} from "./yahoo-week-discovery";

import {
  importYahooScoreboard,
  type YahooRequestSession,
} from "./yahoo-scoreboard";

import {
  importYahooWeekDataFromScoreboard,
} from "./yahoo-week-data";

import {
  findManagerByName,
  validateManagerCoverage,
} from "./league-managers";

import {
  field,
  nodes,
} from "./season-analysis";

export const NEWSLETTER_EVIDENCE_WRITER_POLICY =
  Object.freeze({
    version: "1.1.1",
    maximumYahooRequests: 30,
    maximumPayloadLength: 500000,
    historicalBackfillEnabled: false,
    missedEditionBackfillEnabled: false,
    overwriteExistingEvidence: false,
    commissionerOnly: true,
    publishedHistoricalContextConnected: true,
    productionExecutionVerified: false,
  });

type WriterStatus =
  | "blocked"
  | "outside-window"
  | "no-eligible-week"
  | "conflict"
  | "failed"
  | "ready";

export function completedWeekMatchesEdition(
  weekEnd: string,
  editionDate: string
): boolean {

  function parse(value: string): number {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return NaN;
    }

    const date = new Date(
      `${value}T00:00:00Z`
    );

    if (!Number.isFinite(date.getTime())) {
      return NaN;
    }

    return date.toISOString().slice(0, 10) === value
      ? date.getTime()
      : NaN;
  }

  const end = parse(weekEnd);

  const edition = parse(editionDate);

  if (
    !Number.isFinite(end) ||
    !Number.isFinite(edition) ||
    new Date(edition).getUTCDay() !== 3
  ) {
    return false;
  }

  const difference =
    (edition - end) / 86400000;

  return difference >= 1 &&
    difference <= 3;
}

export function extractNewsletterManagerMap(
  payload: unknown,
  leagueKey: string
): Map<string, string> | null {

  if (
    !/^\d+\.l\.\d+$/.test(leagueKey) ||
    field(payload, "league_key") !== leagueKey
  ) {
    return null;
  }

  const teams = nodes(payload)
    .filter(
      entry =>
        entry.team &&
        typeof entry.team === "object"
    )
    .map(entry => entry.team);

  const mapping =
    new Map<string, string>();

  for (const team of teams) {

    const teamKey =
      field(team, "team_key");

    if (
      !teamKey ||
      !teamKey.startsWith(
        `${leagueKey}.t.`
      )
    ) {
      return null;
    }

    const managers = nodes(team)
      .filter(
        item =>
          item.manager &&
          typeof item.manager === "object"
      )
      .map(item => item.manager);

    if (managers.length !== 1) {
      return null;
    }

    const name =
      field(managers[0], "nickname") ||
      field(managers[0], "name");

    const manager = name
      ? findManagerByName(name)
      : null;

    if (!manager) {
      return null;
    }

    if (
      mapping.has(teamKey) &&
      mapping.get(teamKey) !== manager.id
    ) {
      return null;
    }

    mapping.set(teamKey, manager.id);
  }

  if (
    mapping.size !== 10 ||
    !validateManagerCoverage(
      [...mapping.values()]
    ).valid
  ) {
    return null;
  }

  return mapping;
}

export function getNewsletterEvidenceWriterReadiness() {

  const authorization =
    getNewsletterAuthorization();

  const policy =
    getHistoricalAccessPolicy();

  const authorizationReference =
    process.env.NEWSLETTER_AUTHORIZATION_REFERENCE
      ?.trim();

  const commissionerId =
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim();

  const commissionerEmail =
    process.env.COMMISSIONER_EMAIL
      ?.trim()
      .toLowerCase();

  const requirements = [
    authorization.processingAuthorized,
    authorization.deliveryAuthorized,
    authorization.verifiedDraftIntegration,
    policy.permissions.automaticImport,
    policy.permissions.calculatedStatisticsRetention,
    Boolean(authorizationReference),
    Boolean(commissionerId),
    Boolean(commissionerEmail),
    process.env.NEWSLETTER_SOURCE_WRITER ===
      "enabled",
  ];

  return {
    ready: requirements.every(
      requirement => requirement === true
    ),

    authorizationReference,
    commissionerId,
    commissionerEmail,
  };
}

async function includePublishedHistory(
  payload: NewsletterSourcePayload,
  evidence: NewsletterWeekEvidence,
  now: Date
): Promise<NewsletterSourcePayload> {

  const history =
    await loadPublishedNewsletterHistory(
      evidence.year,
      now
    );

  if (!history) {
    return payload;
  }

  const managers = new Map(
    payload.officialTeams.map(
      team => [
        team.teamId,
        team.managerId,
      ]
    )
  );

  const contexts =
    payload.weekData.matchups.map(game => ({
      matchupId: game.id,
      season: evidence.year,
      week: evidence.week,

      managerIds: [
        managers.get(game.home.id) ?? "",
        managers.get(game.away.id) ?? "",
      ],
    }));

  const evidenceRecords =
    buildPublishedHistoryEvidence(
      history,
      contexts
    );

  if (evidenceRecords.length === 0) {
    return payload;
  }

  const enriched: NewsletterSourcePayload = {
    ...payload,

    historicalSources: {
      games: [],
      currentGames: [],

      careerCoverageVerified: false,
      matchupCoverageVerified: false,
      scoringRecordCoverageVerified: false,

      publishedCareer: history,
    },

    evidenceRecords,
  };

  // Historical context is optional.
  // Preserve a valid weekly source if the
  // combined payload exceeds storage limits.

  if (
    JSON.stringify(enriched).length >
      NEWSLETTER_EVIDENCE_WRITER_POLICY
        .maximumPayloadLength
  ) {
    return payload;
  }

  return enriched;
}

export async function writeCurrentNewsletterWeekEvidence(
  client: SupabaseClient,
  now = new Date()
) {

  let requestCount = 0;

  const outcome = (
    status: WriterStatus,
    reason: string,
    evidence: NewsletterWeekEvidence | null = null,
    reused = false
  ) => ({
    status,
    reason,
    evidence,
    reused,
    requestCount,
    historicalBackfillPerformed: false,
    newsletterPublished: false,
  });

  const readiness =
    getNewsletterEvidenceWriterReadiness();

  if (!readiness.ready) {
    return outcome(
      "blocked",
      "Newsletter source writer is not authorized."
    );
  }

  if (!newsletterDeliveryWindow(now)) {
    return outcome(
      "outside-window",
      "The Wednesday delivery window is closed."
    );
  }

  const activation =
    readNewsletterActivation();

  if (
    !activation ||
    now.getTime() <
      Date.parse(activation.activatedAt)
  ) {
    return outcome(
      "blocked",
      "Newsletter activation has not started."
    );
  }

  const season =
    getFantasySeason(now);

  if (!season) {
    return outcome(
      "no-eligible-week",
      "Fantasy football is currently in the offseason."
    );
  }

  const reference =
    readiness.authorizationReference!;

  const editionDate =
    newsletterLocalDate(now);

  let session: YahooRequestSession | null = null;

  try {

    // Preserve existing source evidence.
    // Use a literal column selection for
    // Supabase's compile-time query parser.

    const existing = await client
      .from("newsletter_week_evidence")
      .select(
        "season,week,scheduled_edition_date,source_reference,authorization_reference,source_verified,scoring_final,season_active,retrieved_at,source_payload"
      )
      .eq(
        "scheduled_edition_date",
        editionDate
      )
      .maybeSingle();

    if (existing.error) {
      return outcome(
        "failed",
        "Existing source lookup failed."
      );
    }

    if (existing.data) {

      const evidence =
        validateNewsletterWeekEvidence(
          existing.data,
          reference,
          now
        );

      if (
        evidence &&
        evidence.year === season &&
        validateNewsletterSourcePayload(
          existing.data.source_payload,
          evidence
        ) &&
        newsletterSourceReference(
          existing.data.source_payload
        ) === existing.data.source_reference
      ) {
        return outcome(
          "ready",
          "Existing verified source reused.",
          evidence,
          true
        );
      }

      return outcome(
        "conflict",
        "Existing source could not be verified and was preserved."
      );
    }

    // Verify the commissioner identity.

    const account =
      await client.auth.admin.getUserById(
        readiness.commissionerId!
      );

    if (
      account.error ||
      !account.data.user ||
      account.data.user.email
        ?.trim()
        .toLowerCase() !==
          readiness.commissionerEmail
    ) {
      return outcome(
        "blocked",
        "Commissioner account could not be verified."
      );
    }

    const userId =
      account.data.user.id;

    session = createYahooRequestSession(
      await yahooAccessToken(userId),

      NEWSLETTER_EVIDENCE_WRITER_POLICY
        .maximumYahooRequests
    );

    const league =
      await discoverYahooLeague(
        session,
        season
      );

    const week =
      getCandidateWeek(league);

    if (
      !week ||
      league.season !== season
    ) {
      requestCount =
        session.getUsage().requests;

      return outcome(
        "no-eligible-week",
        "No completed current-season week was discovered."
      );
    }

    const evidence: NewsletterWeekEvidence = {
      year: season,
      week,
      scheduledEditionDate: editionDate,
      scoringFinal: true,
      sourceVerified: true,
      seasonActive: true,
    };

    const eligibility =
      evaluateForwardOnlyNewsletter({
        requested: evidence,
        activation,
        evidence,
        now,
      });

    if (!eligibility.allowed) {
      requestCount =
        session.getUsage().requests;

      return outcome(
        "blocked",
        eligibility.reason
      );
    }

    const teamsPayload =
      await session.request(
        `league/${encodeURIComponent(league.key)}/teams`
      );

    const managerMap =
      extractNewsletterManagerMap(
        teamsPayload,
        league.key
      );

    if (!managerMap) {
      requestCount =
        session.getUsage().requests;

      return outcome(
        "conflict",
        "All ten manager-to-team identities could not be verified."
      );
    }

    let scoreboardPayload: unknown = null;

    const sharedSession: YahooRequestSession = {

      ...session,

      async request(path: string) {

        const result =
          await session!.request(path);

        if (
          path ===
          `league/${encodeURIComponent(league.key)}/scoreboard;week=${week}`
        ) {
          scoreboardPayload = result;
        }

        return result;
      },
    };

    const scoreboard =
      await importYahooScoreboard(
        userId,
        league.key,
        week,
        sharedSession
      );

    const rawMatchups =
      nodes(scoreboardPayload)
        .filter(
          entry =>
            entry.matchup &&
            typeof entry.matchup === "object"
        )
        .map(entry => entry.matchup);

    if (
      !scoreboard.scoringFinal ||
      scoreboard.season !== season ||
      scoreboard.week !== week ||
      scoreboard.leagueKey !== league.key ||
      scoreboard.games.length !== 5 ||
      rawMatchups.length !== 5 ||
      !rawMatchups.every(matchup => {

        const weekEnd =
          field(matchup, "week_end");

        return (
          Number(field(matchup, "week")) === week &&
          typeof weekEnd === "string" &&
          completedWeekMatchesEdition(
            weekEnd,
            editionDate
          )
        );
      })
    ) {
      requestCount =
        session.getUsage().requests;

      return outcome(
        "no-eligible-week",
        "Final scoring or current-week completion date could not be confirmed."
      );
    }

    const officialTeams =
      scoreboard.games
        .flatMap(game => [game.a, game.b])
        .map(team => ({
          teamId: team.key,

          managerId:
            managerMap.get(team.key) ?? "",

          score: team.points,
        }));

    const weekData =
      await importYahooWeekDataFromScoreboard(
        scoreboard,
        session
      );

    requestCount =
      session.getUsage().requests;

    const weeklyPayload: NewsletterSourcePayload = {
      weekData,
      officialTeams,
    };

    if (
      !validateNewsletterSourcePayload(
        weeklyPayload,
        evidence
      ) ||
      JSON.stringify(weeklyPayload).length >
        NEWSLETTER_EVIDENCE_WRITER_POLICY
          .maximumPayloadLength
    ) {
      return outcome(
        "conflict",
        "Weekly roster and official score reconciliation failed."
      );
    }

    // Capture verified historical context
    // before fingerprinting the entire source.

    const payload =
      await includePublishedHistory(
        weeklyPayload,
        evidence,
        new Date()
      );

    if (
      !validateNewsletterSourcePayload(
        payload,
        evidence
      ) ||
      JSON.stringify(payload).length >
        NEWSLETTER_EVIDENCE_WRITER_POLICY
          .maximumPayloadLength
    ) {
      return outcome(
        "conflict",
        "Combined newsletter evidence did not validate."
      );
    }

    const completedAt =
      new Date();

    if (
      !newsletterDeliveryWindow(completedAt) ||
      newsletterLocalDate(completedAt) !==
        editionDate
    ) {
      return outcome(
        "outside-window",
        "Source retrieval finished outside the current edition window."
      );
    }

    const finalEligibility =
      evaluateForwardOnlyNewsletter({
        requested: evidence,

        activation:
          readNewsletterActivation(),

        evidence,
        now: completedAt,
      });

    const finalReadiness =
      getNewsletterEvidenceWriterReadiness();

    if (
      !finalEligibility.allowed ||
      !finalReadiness.ready ||
      finalReadiness.authorizationReference !==
        reference
    ) {
      return outcome(
        "blocked",
        "Authorization or edition eligibility changed."
      );
    }

    const sourceReference =
      newsletterSourceReference(payload);

    const inserted = await client
      .from("newsletter_week_evidence")
      .insert({
        season,
        week,

        scheduled_edition_date:
          editionDate,

        source_reference:
          sourceReference,

        authorization_reference:
          reference,

        source_verified: true,
        scoring_final: true,
        season_active: true,

        retrieved_at:
          completedAt.toISOString(),

        source_payload: payload,
      });

    if (
      inserted.error &&
      inserted.error.code !== "23505"
    ) {
      return outcome(
        "failed",
        "Verified source storage could not be confirmed."
      );
    }

    // Independently confirm the stored source.
    // Keep this column selection literal as well.

    const confirmed = await client
      .from("newsletter_week_evidence")
      .select(
        "season,week,scheduled_edition_date,source_reference,authorization_reference,source_verified,scoring_final,season_active,retrieved_at,source_payload"
      )
      .eq(
        "scheduled_edition_date",
        editionDate
      )
      .maybeSingle();

    if (
      confirmed.error ||
      !confirmed.data ||
      confirmed.data.source_reference !==
        sourceReference ||
      !validateNewsletterSourcePayload(
        confirmed.data.source_payload,
        evidence
      ) ||
      newsletterSourceReference(
        confirmed.data.source_payload
      ) !== sourceReference
    ) {
      return outcome(
        "conflict",
        "Stored evidence did not match the verified source."
      );
    }

    const verified =
      validateNewsletterWeekEvidence(
        confirmed.data,
        reference,
        new Date()
      );

    if (
      !verified ||
      verified.year !== season ||
      verified.week !== week
    ) {
      return outcome(
        "failed",
        "Stored weekly evidence could not be confirmed."
      );
    }

    return outcome(
      "ready",
      "Current-week evidence verified and stored.",
      verified,
      inserted.error?.code === "23505"
    );

  } catch {

    requestCount =
      session?.getUsage().requests ??
      requestCount;

    return outcome(
      "failed",
      "Trusted newsletter source retrieval or storage failed."
    );
  }
}