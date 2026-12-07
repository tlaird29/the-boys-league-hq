
export type HistoricalAuditInput = {
  startSeason: number;
  targetSeason: number;
  throughSeason: number | null;

  permissions: {
    personalRetrieval: boolean;
    historicalRetention: boolean;
    leaguePublication: boolean;
  };

  source: "none" | "yahoo";
  status: string;
  verified: boolean;
  publicationAuthorized: boolean;

  seasonsVerified: number;
  matchupsVerified: number;
  completedChampionships: number;
  coveragePercentage: number;

  recordsAvailable: boolean;
};

export type HistoricalAuditRequirement = {
  id: string;
  label: string;
  passed: boolean;
  description: string;
};

export function auditHistoricalIntegration(
  input: HistoricalAuditInput
) {
  const validSeasonRange =
    Number.isInteger(input.startSeason) &&
    Number.isInteger(input.targetSeason) &&
    input.startSeason >= 2020 &&
    input.targetSeason >= input.startSeason;

  const expectedSeasons = validSeasonRange
    ? input.targetSeason - input.startSeason + 1
    : 0;

  const expectedCompletedChampionships =
    Math.max(0, expectedSeasons - 1);

  const requirements: HistoricalAuditRequirement[] = [
    {
      id: "season-range",
      label: "Historical season range",
      passed: validSeasonRange,
      description:
        "The historical audit must have a valid season range.",
    },
    {
      id: "retrieval",
      label: "Personal retrieval authorization",
      passed:
        input.permissions.personalRetrieval === true,
      description:
        "Historical retrieval must be authorized.",
    },
    {
      id: "retention",
      label: "Historical retention authorization",
      passed:
        input.permissions.historicalRetention === true,
      description:
        "Historical data retention must be authorized.",
    },
    {
      id: "publication",
      label: "League publication authorization",
      passed:
        input.permissions.leaguePublication === true,
      description:
        "League-facing publication must be authorized.",
    },
    {
      id: "trusted-source",
      label: "Trusted Yahoo source",
      passed: input.source === "yahoo",
      description:
        "Production records must originate from a trusted source.",
    },
    {
      id: "verification",
      label: "Historical pipeline verification",
      passed:
        input.verified === true &&
        input.status === "verified",
      description:
        "Historical identity, schedule and matchup verification must pass.",
    },
    {
      id: "target-season",
      label: "Current historical season coverage",
      passed:
        validSeasonRange &&
        input.throughSeason === input.targetSeason,
      description:
        "The verified source must reach the requested season.",
    },
    {
      id: "season-count",
      label: "Complete historical season count",
      passed:
        validSeasonRange &&
        input.seasonsVerified === expectedSeasons,
      description:
        "Every expected historical season must be verified.",
    },
    {
      id: "matchups",
      label: "Verified historical matchups",
      passed:
        Number.isInteger(input.matchupsVerified) &&
        input.matchupsVerified > 0,
      description:
        "Verified historical matchups must be available.",
    },
    {
      id: "championships",
      label: "Completed championship coverage",
      passed:
        validSeasonRange &&
        Number.isInteger(input.completedChampionships) &&
        input.completedChampionships >=
          expectedCompletedChampionships &&
        input.completedChampionships <= expectedSeasons,
      description:
        "All previous completed seasons must have verified championships.",
    },
    {
      id: "coverage",
      label: "Historical coverage percentage",
      passed: input.coveragePercentage === 100,
      description:
        "Historical verification must reach 100% coverage.",
    },
    {
      id: "records",
      label: "Official Record Book availability",
      passed: input.recordsAvailable === true,
      description:
        "Verified official records must be available.",
    },
    {
      id: "approval",
      label: "Snapshot publication approval",
      passed: input.publicationAuthorized === true,
      description:
        "The verified snapshot must be approved for publication.",
    },
  ];

  const passedRequirements =
    requirements.filter(item => item.passed).length;

  const pendingRequirements =
    requirements.filter(item => !item.passed);

  return {
    expectedSeasons,
    expectedCompletedChampionships,

    requirements,
    passedRequirements,

    totalRequirements: requirements.length,

    pendingRequirements,

    readinessPercentage: Math.round(
      passedRequirements /
      requirements.length * 100
    ),

    readyForPublication:
      pendingRequirements.length === 0,

    status:
      pendingRequirements.length === 0
        ? "ready" as const
        : "blocked" as const,
  };
}
