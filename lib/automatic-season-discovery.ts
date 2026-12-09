
export type DiscoveredFantasySeason = {
  season: number;
  leagueKey: string;
  leagueName: string;
  gameCode: string;
  teamCount: number;
  commissionerVerified: boolean;
  continuityVerified: boolean;
  sourceAuthorized: boolean;
  finished: boolean;
  retrievedAt: string;
};

export const AUTOMATIC_SEASON_POLICY = {
  firstSeason: 2020,
  expectedTeamCount: 10,
  gameCode: "nfl",
  maximumDiscoveryAgeHours: 48,
  commissionerApprovalRequired: false,
  automaticDiscoveryEnabled: false,
} as const;

export function validDiscoveredSeason(
  candidate: DiscoveredFantasySeason,
  now = Date.now()
): boolean {
  if (!candidate) return false;

  const retrieved = Date.parse(
    candidate.retrievedAt
  );

  const age = now - retrieved;

  return (
    Number.isInteger(candidate.season) &&
    candidate.season >=
      AUTOMATIC_SEASON_POLICY.firstSeason &&
    candidate.season <= 2100 &&
    /^\d+\.l\.\d+$/.test(
      candidate.leagueKey
    ) &&
    typeof candidate.leagueName === "string" &&
    candidate.leagueName.trim().length > 0 &&
    candidate.gameCode ===
      AUTOMATIC_SEASON_POLICY.gameCode &&
    candidate.teamCount ===
      AUTOMATIC_SEASON_POLICY.expectedTeamCount &&
    candidate.commissionerVerified === true &&
    candidate.continuityVerified === true &&
    candidate.sourceAuthorized === true &&
    typeof candidate.finished === "boolean" &&
    Number.isFinite(retrieved) &&
    age >= 0 &&
    age <=
      AUTOMATIC_SEASON_POLICY
        .maximumDiscoveryAgeHours *
        3600000
  );
}

export function discoverNextFantasySeason(
  input: {
    currentSeason: number;
    currentLeagueKey: string;
    candidates: readonly DiscoveredFantasySeason[];
    now?: number;
  }
) {
  const now = input.now ?? Date.now();

  const nextSeason =
    input.currentSeason + 1;

  const candidates = input.candidates.filter(
    candidate =>
      candidate.season === nextSeason
  );

  const verified = candidates.filter(
    candidate =>
      validDiscoveredSeason(candidate, now) &&
      candidate.leagueKey !==
        input.currentLeagueKey
  );

  if (candidates.length === 0) {
    return {
      status: "not-discovered" as const,
      candidate: null,
    };
  }

  if (
    candidates.length !== 1 ||
    verified.length !== 1
  ) {
    return {
      status: "unverified" as const,
      candidate: null,
    };
  }

  return {
    status: "discovered" as const,
    candidate: verified[0],
  };
}
