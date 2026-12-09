
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  NEWSLETTER_INTELLIGENCE_POLICY,
} from "./newsletter-historical-intelligence";

import {
  buildNewsletterEditorialMemory,
  validNewsletterMemoryEdition,
  type NewsletterEditorialMemory,
  type NewsletterMemoryEdition,
} from "./newsletter-editorial-memory";

type NewsletterMemoryDatabaseRow = {
  season: number;
  week: number;
  revision: number | string;
  publication_reference: string;
  storyline_keys: string[];
  punchlines: string[];
  opening: string;
  published_at: string;
};

export type NewsletterMemoryReadResult = {
  status: "blocked" | "ready" | "failed";
  memory: NewsletterEditorialMemory | null;
};

export type NewsletterMemoryWriteResult = {
  status:
    | "blocked"
    | "invalid"
    | "recorded"
    | "unchanged"
    | "failed";
};

export type NewsletterPublicationReceipt = {
  season: number;
  week: number;
  revision: number;
  publicationReference: string;
  publishedAt: string;
  status: "published";
};

export type NewsletterPublicationVerifier = (
  season: number,
  week: number
) => Promise<NewsletterPublicationReceipt | null>;

function memoryAccessAllowed(): boolean {

  const policy = getHistoricalAccessPolicy();

  return (
    NEWSLETTER_INTELLIGENCE_POLICY.productionEnabled &&
    policy.automaticNewsletterAllowed &&
    policy.permissions.historicalRetention &&
    policy.permissions.calculatedStatisticsRetention
  );
}

function validEditionDate(
  season: number,
  week: number
): boolean {

  return (
    Number.isInteger(season) &&
    season >= 2020 &&
    season <= 2100 &&
    Number.isInteger(week) &&
    week >= 1 &&
    week <= 18
  );
}

export async function loadNewsletterEditorialMemory(
  client: SupabaseClient,
  season: number,
  week: number
): Promise<NewsletterMemoryReadResult> {

  if (!memoryAccessAllowed()) {
    return {
      status: "blocked",
      memory: null,
    };
  }

  if (!validEditionDate(season, week)) {
    return {
      status: "failed",
      memory: null,
    };
  }

  try {

    const editions: NewsletterMemoryEdition[] = [];

    const pageSize = 100;

    for (let offset = 0; ; offset += pageSize) {

      const { data, error } = await client
        .from("newsletter_editorial_memory")
        .select(
          "season,week,revision,publication_reference,storyline_keys,punchlines,opening,published_at"
        )
        .or(
          `season.lt.${season},` +
          `and(season.eq.${season},week.lt.${week})`
        )
        .order("season", {
          ascending: false,
        })
        .order("week", {
          ascending: false,
        })
        .range(
          offset,
          offset + pageSize - 1
        )
        .returns<NewsletterMemoryDatabaseRow[]>();

      if (
        error ||
        !data ||
        !Array.isArray(data)
      ) {
        throw new Error(
          "Newsletter memory retrieval failed."
        );
      }

      for (const row of data) {

        const edition: NewsletterMemoryEdition = {
          season: row.season,
          week: row.week,
          revision: Number(row.revision),
          publicationReference:
            row.publication_reference,
          storylineKeys: row.storyline_keys,
          punchlines: row.punchlines,
          opening: row.opening,
          publishedAt: row.published_at,
        };

        if (!validNewsletterMemoryEdition(edition)) {
          throw new Error(
            "Invalid stored newsletter memory."
          );
        }

        editions.push(edition);
      }

      if (data.length < pageSize) {
        break;
      }

      if (offset >= 2000) {
        throw new Error(
          "Newsletter memory coverage exceeded."
        );
      }
    }

    return {
      status: "ready",
      memory: buildNewsletterEditorialMemory(
        editions,
        season,
        week
      ),
    };

  } catch {

    return {
      status: "failed",
      memory: null,
    };
  }
}

export async function recordPublishedNewsletterMemory(
  client: SupabaseClient,
  edition: NewsletterMemoryEdition,
  verifyPublication: NewsletterPublicationVerifier
): Promise<NewsletterMemoryWriteResult> {

  if (!memoryAccessAllowed()) {
    return {
      status: "blocked",
    };
  }

  if (!validNewsletterMemoryEdition(edition)) {
    return {
      status: "invalid",
    };
  }

  try {

    const publication =
      await verifyPublication(
        edition.season,
        edition.week
      );

    if (
      !publication ||
      publication.status !== "published" ||
      publication.season !== edition.season ||
      publication.week !== edition.week ||
      publication.revision !== edition.revision ||
      publication.publicationReference !==
        edition.publicationReference ||
      Date.parse(publication.publishedAt) !==
        Date.parse(edition.publishedAt)
    ) {
      return {
        status: "invalid",
      };
    }

    const { data, error } = await client.rpc(
      "record_newsletter_editorial_memory",
      {
        p_season: edition.season,
        p_week: edition.week,
        p_revision: edition.revision,
        p_publication_reference:
          edition.publicationReference,
        p_storyline_keys:
          [...edition.storylineKeys],
        p_punchlines:
          [...edition.punchlines],
        p_opening: edition.opening,
        p_published_at: edition.publishedAt,
      }
    );

    if (
      error ||
      typeof data !== "boolean"
    ) {
      return {
        status: "failed",
      };
    }

    return {
      status:
        data ? "recorded" : "unchanged",
    };

  } catch {

    return {
      status: "failed",
    };
  }
}
