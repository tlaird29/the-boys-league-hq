
import type {
  HistoricalStoryline,
  HistoricalStorylineCategory,
} from "./newsletter-historical-intelligence";

export type NewsletterEvidenceRecord = {
  source: string;
  recordId: string;
  revision: number;
  verified: boolean;
  season: number;
  week?: number;
  claims: readonly {
    category: HistoricalStorylineCategory;
    managerIds: readonly string[];
    fact: string;
  }[];
};

export type NewsletterEvidenceRegistry = {
  supports: (
    storyline: HistoricalStoryline
  ) => boolean;
  recordCount: number;
  conflictCount: number;
};

function evidenceKey(
  source: string,
  recordId: string
): string {

  return JSON.stringify([
    source,
    recordId,
  ]);
}

function canonicalRecord(
  record: NewsletterEvidenceRecord
): string {

  const claims = record.claims
    .map(claim =>
      JSON.stringify({
        category: claim.category,
        managerIds:
          [...claim.managerIds].sort(),
        fact: claim.fact,
      })
    )
    .sort();

  return JSON.stringify({
    source: record.source,
    recordId: record.recordId,
    revision: record.revision,
    verified: record.verified,
    season: record.season,
    week: record.week ?? null,
    claims,
  });
}

function validRecord(
  record: NewsletterEvidenceRecord
): boolean {

  return (
    typeof record.source === "string" &&
    record.source.trim().length > 0 &&
    record.source.length <= 100 &&
    typeof record.recordId === "string" &&
    record.recordId.trim().length > 0 &&
    record.recordId.length <= 200 &&
    Number.isSafeInteger(record.revision) &&
    record.revision > 0 &&
    record.verified === true &&
    Number.isInteger(record.season) &&
    record.season >= 2020 &&
    record.season <= 2100 &&
    (
      record.week === undefined ||
      (
        Number.isInteger(record.week) &&
        record.week >= 1 &&
        record.week <= 18
      )
    ) &&
    Array.isArray(record.claims) &&
    record.claims.length > 0 &&
    record.claims.every(
      (claim: NewsletterEvidenceRecord["claims"][number]) =>
        typeof claim.fact === "string" &&
        claim.fact.trim().length > 0 &&
        claim.fact.length <= 500 &&
        Array.isArray(claim.managerIds) &&
        claim.managerIds.length > 0 &&
        new Set(claim.managerIds).size ===
          claim.managerIds.length &&
        claim.managerIds.every(
          (managerId: unknown) =>
            typeof managerId === "string" &&
            managerId.trim().length > 0
        )
    )
  );
}

export function createNewsletterEvidenceRegistry(
  records: readonly NewsletterEvidenceRecord[]
): NewsletterEvidenceRegistry {

  const groups =
    new Map<
      string,
      NewsletterEvidenceRecord[]
    >();

  for (const record of records) {

    const key = evidenceKey(
      record.source,
      record.recordId
    );

    const group = groups.get(key) ?? [];

    group.push(record);

    groups.set(key, group);
  }

  const accepted =
    new Map<
      string,
      NewsletterEvidenceRecord
    >();

  let conflictCount = 0;

  for (const [key, group] of groups) {

    if (
      group.some(record =>
        !Number.isSafeInteger(record.revision) ||
        record.revision < 1
      )
    ) {
      conflictCount += 1;
      continue;
    }

    const latestRevision =
      Math.max(
        ...group.map(record => record.revision)
      );

    const latest = group.filter(record =>
      record.revision === latestRevision
    );

    if (
      !latest.every(validRecord)
    ) {
      conflictCount += 1;
      continue;
    }

    const fingerprints = new Set(
      latest.map(canonicalRecord)
    );

    if (fingerprints.size !== 1) {
      conflictCount += 1;
      continue;
    }

    const record = latest[0];

    accepted.set(key, {
      ...record,
      claims: record.claims.map(claim => ({
        ...claim,
        managerIds: [...claim.managerIds],
      })),
    });
  }

  function supports(
    storyline: HistoricalStoryline
  ): boolean {

    if (
      !storyline ||
      !storyline.evidence ||
      storyline.evidence.verified !== true
    ) {
      return false;
    }

    const record = accepted.get(
      evidenceKey(
        storyline.evidence.source,
        storyline.evidence.recordId
      )
    );

    if (
      !record ||
      record.revision !==
        storyline.evidence.revision ||
      record.season !== storyline.season ||
      record.week !== storyline.week
    ) {
      return false;
    }

    const managers =
      [...storyline.managerIds].sort();

    return record.claims.some(claim =>

      claim.category === storyline.category &&
      claim.fact === storyline.fact &&
      JSON.stringify(
        [...claim.managerIds].sort()
      ) === JSON.stringify(managers)

    );
  }

  return {
    supports,
    recordCount: accepted.size,
    conflictCount,
  };
}
