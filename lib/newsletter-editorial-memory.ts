
import type {
  NewsletterStorylineHistory,
} from "./newsletter-historical-intelligence";

export const NEWSLETTER_MEMORY_POLICY =
  Object.freeze({
    maximumStoredPunchlines: 40,
    maximumStorylineKeys: 8,
    maximumRecentEditions: 12,
    similarityThreshold: 0.72,
    maximumOpeningLength: 1000,
    maximumPunchlineLength: 500,
  });

export type NewsletterMemoryEdition = {
  season: number;
  week: number;
  revision: number;
  publicationReference: string;
  storylineKeys: readonly string[];
  punchlines: readonly string[];
  opening: string;
  publishedAt: string;
};

export type NewsletterEditorialMemory = {
  storylineHistory: NewsletterStorylineHistory[];
  recentPunchlines: string[];
  recentOpenings: string[];
  editionCount: number;
};

export type NewsletterOriginalityIssue = {
  category: "opening" | "punchline";
  text: string;
  similarity: number;
  previousText: string;
};

function validText(
  value: unknown,
  maximum: number
): value is string {

  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maximum
  );
}

export function validNewsletterMemoryEdition(
  edition: NewsletterMemoryEdition
): boolean {

  return (
    !!edition &&
    Number.isInteger(edition.season) &&
    edition.season >= 2020 &&
    edition.season <= 2100 &&
    Number.isInteger(edition.week) &&
    edition.week >= 1 &&
    edition.week <= 18 &&
    Number.isSafeInteger(edition.revision) &&
    edition.revision > 0 &&
    validText(
      edition.publicationReference,
      200
    ) &&
    Array.isArray(edition.storylineKeys) &&
    edition.storylineKeys.length <=
      NEWSLETTER_MEMORY_POLICY.maximumStorylineKeys &&
    edition.storylineKeys.every(
      (key: unknown) => validText(key, 200)
    ) &&
    new Set(edition.storylineKeys).size ===
      edition.storylineKeys.length &&
    Array.isArray(edition.punchlines) &&
    edition.punchlines.length <=
      NEWSLETTER_MEMORY_POLICY.maximumStoredPunchlines &&
    edition.punchlines.every(
      (line: unknown) =>
        validText(
          line,
          NEWSLETTER_MEMORY_POLICY.maximumPunchlineLength
        )
    ) &&
    typeof edition.opening === "string" &&
    edition.opening.length <=
      NEWSLETTER_MEMORY_POLICY.maximumOpeningLength &&
    typeof edition.publishedAt === "string" &&
    Number.isFinite(
      Date.parse(edition.publishedAt)
    ) &&
    Date.parse(edition.publishedAt) <= Date.now()
  );
}

function escapeRegex(
  value: string
): string {

  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

export function normalizeEditorialText(
  text: string,
  entityNames: readonly string[] = []
): string {

  let normalized =
    text.normalize("NFKC").toLowerCase();

  const names = [...new Set(entityNames)]
    .filter(name =>
      typeof name === "string" &&
      name.trim().length >= 2
    )
    .sort((a, b) => b.length - a.length);

  for (const name of names) {

    normalized = normalized.replace(
      new RegExp(
        `\\b${escapeRegex(name.toLowerCase())}\\b`,
        "gu"
      ),
      " entity "
    );
  }

  return normalized
    .replace(/\d+(?:[.,]\d+)*/g, " number ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function shingles(
  text: string
): Set<string> {

  const words = text.split(" ").filter(Boolean);

  if (words.length < 2) {
    return new Set(words);
  }

  return new Set(
    words.slice(0, -1).map(
      (word, index) =>
        `${word} ${words[index + 1]}`
    )
  );
}

export function editorialSimilarity(
  first: string,
  second: string,
  entityNames: readonly string[] = []
): number {

  const a = normalizeEditorialText(
    first,
    entityNames
  );

  const b = normalizeEditorialText(
    second,
    entityNames
  );

  if (!a || !b) {
    return 0;
  }

  if (a === b) {
    return 1;
  }

  const firstSet = shingles(a);
  const secondSet = shingles(b);

  const intersection =
    [...firstSet].filter(value =>
      secondSet.has(value)
    ).length;

  return (
    2 * intersection /
    (firstSet.size + secondSet.size)
  );
}

export function buildNewsletterEditorialMemory(
  editions: readonly NewsletterMemoryEdition[],
  season: number,
  week: number
): NewsletterEditorialMemory {

  const accepted =
    new Map<string, NewsletterMemoryEdition>();

  const conflicts = new Set<string>();

  for (const edition of editions) {

    if (!validNewsletterMemoryEdition(edition)) {
      continue;
    }

    if (
      edition.season > season ||
      (
        edition.season === season &&
        edition.week >= week
      )
    ) {
      continue;
    }

    const key =
      `${edition.season}:${edition.week}`;

    if (conflicts.has(key)) {
      continue;
    }

    const previous = accepted.get(key);

    if (
      previous &&
      previous.revision === edition.revision &&
      JSON.stringify(previous) !==
        JSON.stringify(edition)
    ) {
      accepted.delete(key);
      conflicts.add(key);
      continue;
    }

    if (
      !previous ||
      edition.revision > previous.revision
    ) {
      accepted.set(key, edition);
    }
  }

  const ordered = [...accepted.values()]
    .sort((a, b) =>
      b.season - a.season ||
      b.week - a.week
    );

  const recent = ordered.slice(
    0,
    NEWSLETTER_MEMORY_POLICY.maximumRecentEditions
  );

  return {
    storylineHistory: ordered.flatMap(
      edition =>
        edition.storylineKeys.map(storylineKey => ({
          storylineKey,
          season: edition.season,
          week: edition.week,
        }))
    ),

    recentPunchlines: [
      ...new Set(
        recent.flatMap(edition =>
          [...edition.punchlines]
        )
      ),
    ],

    recentOpenings: [
      ...new Set(
        recent.map(edition => edition.opening)
          .filter(Boolean)
      ),
    ],

    editionCount: ordered.length,
  };
}

export function reviewNewsletterOriginality(
  opening: string,
  punchlines: readonly string[],
  memory: NewsletterEditorialMemory,
  entityNames: readonly string[] = []
): NewsletterOriginalityIssue[] {

  const issues: NewsletterOriginalityIssue[] = [];

  function compare(
    category: "opening" | "punchline",
    text: string,
    previousTexts: readonly string[]
  ) {

    let strongest = 0;
    let previousText = "";

    for (const previous of previousTexts) {

      const similarity = editorialSimilarity(
        text,
        previous,
        entityNames
      );

      if (similarity > strongest) {
        strongest = similarity;
        previousText = previous;
      }
    }

    if (
      strongest >=
        NEWSLETTER_MEMORY_POLICY.similarityThreshold
    ) {
      issues.push({
        category,
        text,
        similarity: strongest,
        previousText,
      });
    }
  }

  compare(
    "opening",
    opening,
    memory.recentOpenings
  );

  const checkedPunchlines = [
    ...memory.recentPunchlines,
  ];

  for (const punchline of punchlines) {

    compare(
      "punchline",
      punchline,
      checkedPunchlines
    );

    checkedPunchlines.push(punchline);
  }

  return issues;
}
