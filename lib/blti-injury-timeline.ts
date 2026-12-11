import type {
  BltiInjuryTimeline,
  BltiInjuryContext,
} from "./blti-injury-valuation";

export const BLTI_INJURY_TIMELINES:
  readonly BltiInjuryTimeline[] = [];

export const BLTI_INJURY_TIMELINE_POLICY = {
  maximumAgeHours: 168,
  automaticSourceVerified: false,
  officialRulingsEnabled: false,
} as const;

export function validateBltiInjuryTimelines(
  rows: readonly BltiInjuryTimeline[],
  season: number,
  now = Date.now()
) {
  const counts = new Map<string, number>();

  for (const row of rows) {
    if (row.season !== season) continue;

    counts.set(
      row.playerId,
      (counts.get(row.playerId) ?? 0) + 1
    );
  }

  const accepted = rows.filter(row => {
    if (
      row.season !== season ||
      !row.playerId.trim() ||
      !row.source.trim() ||
      counts.get(row.playerId) !== 1
    ) {
      return false;
    }

    const ageHours =
      (now - Date.parse(row.verifiedAt)) /
      3600000;

    if (
      !Number.isFinite(ageHours) ||
      ageHours < 0 ||
      ageHours >
        BLTI_INJURY_TIMELINE_POLICY
          .maximumAgeHours
    ) {
      return false;
    }

    if (row.status === "temporary") {
      return (
        row.expectedReturnWeek !== null &&
        Number.isInteger(
          row.expectedReturnWeek
        ) &&
        row.expectedReturnWeek >= 1 &&
        row.expectedReturnWeek <= 19
      );
    }

    return (
      (
        row.status === "season-ending" ||
        row.status === "indefinite-ir"
      ) &&
      row.expectedReturnWeek === null
    );
  });

  return {
    timelines: accepted,
    acceptedCount: accepted.length,
    rejectedCount:
      rows.filter(
        row => row.season === season
      ).length - accepted.length,
    automaticSourceVerified: false,
    officialRulingsEnabled: false,
  };
}

export function buildBltiInjuryContext(
  season: number,
  throughWeek: number,
  fantasyChampionshipWeek: number,
  rows: readonly BltiInjuryTimeline[] =
    BLTI_INJURY_TIMELINES
): BltiInjuryContext {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 0 ||
    throughWeek > 18 ||
    !Number.isInteger(
      fantasyChampionshipWeek
    ) ||
    fantasyChampionshipWeek < 1 ||
    fantasyChampionshipWeek > 18
  ) {
    throw new Error(
      "Invalid BLTI injury valuation period."
    );
  }

  const validated =
    validateBltiInjuryTimelines(
      rows,
      season
    );

  return {
    season,
    throughWeek,
    fantasyChampionshipWeek,
    timelines: validated.timelines,
  };
}