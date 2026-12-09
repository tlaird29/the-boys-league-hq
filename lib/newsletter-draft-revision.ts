
import { createHash } from "node:crypto";

export type NewsletterDraftRevisionSource = {
  id: unknown;
  updated_at: unknown;
  status: unknown;
  sections: unknown;
  history: unknown;
};

function canonical(value: unknown): unknown {

  if (Array.isArray(value)) {
    return value.map(canonical);
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {

    const record =
      value as Record<string, unknown>;

    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map(key => [
          key,
          canonical(record[key]),
        ])
    );
  }

  return value;
}

export function getNewsletterDraftRevision(
  draft:
    NewsletterDraftRevisionSource |
    null |
    undefined
): string {

  if (!draft) {
    return "new";
  }

  return createHash("sha256")
    .update(
      JSON.stringify(
        canonical({
          id: draft.id,
          updatedAt: draft.updated_at,
          status: draft.status,
          sections: draft.sections,
          history: draft.history,
        })
      )
    )
    .digest("hex");
}

export function validNewsletterDraftRevision(
  revision: unknown
): revision is string {

  return (
    typeof revision === "string" &&
    (
      revision === "new" ||
      /^[a-f0-9]{64}$/.test(revision)
    )
  );
}

export function newsletterDraftRevisionMatches(
  expected: unknown,
  draft:
    NewsletterDraftRevisionSource |
    null |
    undefined
): boolean {

  return (
    validNewsletterDraftRevision(expected) &&
    expected ===
      getNewsletterDraftRevision(draft)
  );
}

export function nextNewsletterDraftTimestamp(
  previous: unknown,
  now = Date.now()
): string {

  const previousTime =
    typeof previous === "string"
      ? Date.parse(previous)
      : NaN;

  const nextTime =
    Number.isFinite(previousTime)
      ? Math.max(now, previousTime + 1)
      : now;

  return new Date(nextTime)
    .toISOString();
}
