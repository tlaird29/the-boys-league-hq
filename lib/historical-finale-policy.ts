
export const HISTORICAL_FINALE_POLICY = Object.freeze({
  firstSeason: 2020,
  processingOrder: "oldest-first",
  includeCompletedHistoricalSeasons: true,
  requireVerifiedSeasonCompletion: true,
  requireVerifiedHistoricalCoverage: true,
  generateAnnualAwards: true,
  generateManagerSuperlatives: true,
  generatePlayerSuperlatives: true,
  generateSeasonArchives: true,
  generateSeasonDocumentaries: true,
  generateHistoricalNewsletters: false,
  requireAwardApproval: true,
  requireFinalVideoApproval: true,
  targetVideoDurationSeconds: 120,
  minimumVideoDurationSeconds: 115,
  maximumVideoDurationSeconds: 125,
  maximumConcurrentDocumentaries: 1,
  maximumAutomaticSpendingCents: 0,
  productionExecutionEnabled: false,
});

export type HistoricalFinaleStage =
  | "awaiting-season-completion"
  | "awaiting-historical-coverage"
  | "awaiting-award-generation"
  | "awaiting-award-approval"
  | "awaiting-award-publication"
  | "awaiting-archive"
  | "awaiting-documentary-production"
  | "awaiting-documentary-approval"
  | "awaiting-documentary-publication"
  | "complete"
  | "blocked";

export function validFinaleSeason(
  season: number
): boolean {
  return (
    Number.isInteger(season) &&
    season >= HISTORICAL_FINALE_POLICY.firstSeason &&
    season <= 2100
  );
}

export function historicalFinaleSeasons(
  currentSeason: number
): number[] {
  if (!validFinaleSeason(currentSeason)) {
    return [];
  }

  return Array.from(
    {
      length:
        currentSeason -
        HISTORICAL_FINALE_POLICY.firstSeason + 1,
    },
    (_, index) =>
      HISTORICAL_FINALE_POLICY.firstSeason + index
  );
}
