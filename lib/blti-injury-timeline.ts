import type {
  BltiInjuryTimeline,
  BltiInjuryContext,
} from "./blti-injury-valuation";

export const BLTI_INJURY_TIMELINES:
  readonly BltiInjuryTimeline[] = [];

export function buildBltiInjuryContext(
  season: number,
  throughWeek: number,
  fantasyChampionshipWeek: number
): BltiInjuryContext {
  return {
    season,
    throughWeek,
    fantasyChampionshipWeek,

    timelines:
      BLTI_INJURY_TIMELINES.filter(
        row => row.season === season
      ),
  };
}