
import {
  LEAGUE_START_YEAR,
} from "./league-managers";

export type TrophyEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
};

export type TrophyEditionRevision<
  T extends TrophyEdition
> = {
  revision: number;
  edition: T;
};

export type TrophyRevisionResult<
  T extends TrophyEdition
> = {
  status:
    | "updated"
    | "unchanged"
    | "rejected"
    | "blocked";

  editions: readonly TrophyEditionRevision<T>[];
};

export function isValidTrophyRevision<
  T extends TrophyEdition
>(
  entry: TrophyEditionRevision<T>
): boolean {

  return (
    Number.isSafeInteger(entry.revision) &&
    entry.revision > 0 &&
    Number.isSafeInteger(entry.edition.season) &&
    entry.edition.season >= LEAGUE_START_YEAR &&
    entry.edition.season <= 2100 &&
    entry.edition.seasonComplete === true &&
    entry.edition.historicalCoverageVerified === true &&
    entry.edition.publicationAuthorized === true
  );
}

function canonical(value: unknown): string {

  if (Array.isArray(value)) {
    return `[${value.map(canonical).join(",")}]`;
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    const record =
      value as Record<string, unknown>;

    return `{${Object.keys(record)
      .sort()
      .filter(key => record[key] !== undefined)
      .map(key =>
        `${JSON.stringify(key)}:${canonical(record[key])}`
      )
      .join(",")}}`;
  }

  return JSON.stringify(value) ?? "null";
}

export function reconcileTrophyRevisions<
  T extends TrophyEdition
>(
  existing: readonly TrophyEditionRevision<T>[],
  incoming: readonly TrophyEditionRevision<T>[],
  publicationAuthorized: boolean,
  validateEdition: (edition: T) => boolean
): TrophyRevisionResult<T> {

  if (publicationAuthorized !== true) {
    return {
      status: "blocked",
      editions: [],
    };
  }

  const rejected: TrophyRevisionResult<T> = {
    status: "rejected",
    editions: existing,
  };

  const seasons = new Map<
    number,
    TrophyEditionRevision<T>
  >();

  try {

    for (const entry of existing) {

      if (
        !isValidTrophyRevision(entry) ||
        !validateEdition(entry.edition) ||
        seasons.has(entry.edition.season)
      ) {
        return {
          status: "rejected",
          editions: [],
        };
      }

      seasons.set(
        entry.edition.season,
        entry
      );
    }

    let changed = false;

    for (const entry of incoming) {

      if (
        !isValidTrophyRevision(entry) ||
        !validateEdition(entry.edition)
      ) {
        return rejected;
      }

      const previous = seasons.get(
        entry.edition.season
      );

      if (previous) {

        if (
          entry.revision < previous.revision
        ) {
          return rejected;
        }

        if (
          entry.revision === previous.revision
        ) {

          if (
            canonical(entry.edition) !==
            canonical(previous.edition)
          ) {
            return rejected;
          }

          continue;
        }
      }

      seasons.set(
        entry.edition.season,
        entry
      );

      changed = true;
    }

    return {
      status: changed
        ? "updated"
        : "unchanged",

      editions: [...seasons.values()]
        .sort(
          (a, b) =>
            a.edition.season -
            b.edition.season
        ),
    };

  } catch {

    return rejected;
  }
}
