import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getHistoricalDatabaseRuntime,
} from "./historical-database-runtime";

import {
  readCareerRecordDatabase,
} from "./career-record-database-reader";

import {
  isActiveManager,
  LEAGUE_START_YEAR,
} from "./league-managers";

import {
  validPublishedNewsletterHistory,
  type PublishedCareerPair,
  type PublishedNewsletterHistory,
} from "./newsletter-published-history";

import type {
  LeagueHistoricalRecords,
} from "./league-data-provider";

function object(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export function preparePublishedNewsletterHistory(
  records: LeagueHistoricalRecords,
  throughSeason: number,
  revision: number,
  fingerprint: string,
  currentSeason: number
): PublishedNewsletterHistory | null {
  try {
    if (throughSeason !== currentSeason - 1) {
      return null;
    }

    const rows = records.lifetime.headToHead;

    if (!Array.isArray(rows)) {
      return null;
    }

    const directional =
      new Map<string, (typeof rows)[number]>();

    for (const row of rows) {
      if (
        !isActiveManager(row.managerId) ||
        !isActiveManager(row.opponentId) ||
        row.managerId === row.opponentId
      ) {
        return null;
      }

      const key =
        `${row.managerId}:${row.opponentId}`;

      if (directional.has(key)) {
        return null;
      }

      directional.set(key, row);
    }

    const pairs: PublishedCareerPair[] = [];

    for (const row of rows) {
      const reverse = directional.get(
        `${row.opponentId}:${row.managerId}`
      );

      if (
        !reverse ||
        reverse.games !== row.games ||
        reverse.wins !== row.losses ||
        reverse.losses !== row.wins ||
        reverse.ties !== row.ties
      ) {
        return null;
      }

      if (row.managerId >= row.opponentId) {
        continue;
      }

      pairs.push({
        managerA: row.managerId,
        managerB: row.opponentId,
        winsA: row.wins,
        winsB: row.losses,
        ties: row.ties,
        games: row.games,
      });
    }

    const champions =
      records.championshipHistory.championships
        .map(champion => ({
          season: champion.season,
          managerId: champion.managerId,
        }))
        .sort((a, b) => a.season - b.season);

    const history: PublishedNewsletterHistory = {
      throughSeason,
      revision,
      fingerprint,

      pairs: pairs.sort(
        (a, b) =>
          a.managerA.localeCompare(b.managerA) ||
          a.managerB.localeCompare(b.managerB)
      ),

      champions,
    };

    return validPublishedNewsletterHistory(
      history,
      currentSeason
    )
      ? history
      : null;
  } catch {
    return null;
  }
}

export async function loadPublishedNewsletterHistory(
  currentSeason: number,
  now = new Date()
): Promise<PublishedNewsletterHistory | null> {
  const policy = getHistoricalAccessPolicy();

  const authorization =
    getNewsletterAuthorization();

  const authorizationReference =
    process.env.HISTORICAL_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !Number.isInteger(currentSeason) ||
    currentSeason <= LEAGUE_START_YEAR ||
    currentSeason > 2100 ||
    !policy.historicalRecordPublicationAllowed ||
    !policy.permissions.aiProcessing ||
    !policy.permissions.newsletterDelivery ||
    !authorization.processingAuthorized ||
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorizationReference
  ) {
    return null;
  }

  try {
    const database =
      getHistoricalDatabaseRuntime();

    if (
      !database.enabled ||
      !database.careerRecords
    ) {
      return null;
    }

    const raw =
      await database.careerRecords();

    if (
      !object(raw) ||
      raw.authorizationReference !==
        authorizationReference ||
      typeof raw.revision !== "number" ||
      typeof raw.fingerprint !== "string" ||
      typeof raw.publishedAt !== "string" ||
      !Number.isFinite(
        Date.parse(raw.publishedAt)
      ) ||
      Date.parse(raw.publishedAt) >
        now.getTime()
    ) {
      return null;
    }

    const verified =
      await readCareerRecordDatabase(
        policy.permissions,
        async () => raw
      );

    const snapshot = verified.snapshot;

    if (
      verified.status !== "verified" ||
      !snapshot ||
      snapshot.source !== "yahoo" ||
      !snapshot.verified ||
      !snapshot.publicationAuthorized ||
      !snapshot.records ||
      snapshot.throughSeason !==
        currentSeason - 1 ||
      snapshot.coveragePercentage !== 100 ||
      snapshot.seasonsVerified !==
        currentSeason - LEAGUE_START_YEAR ||
      snapshot.completedChampionships !==
        currentSeason - LEAGUE_START_YEAR
    ) {
      return null;
    }

    return preparePublishedNewsletterHistory(
      snapshot.records,
      snapshot.throughSeason,
      raw.revision,
      raw.fingerprint,
      currentSeason
    );
  } catch {
    // Missing historical context must not prevent
    // a verified current-week newsletter.
    return null;
  }
}