import type {
  FantasyCalcMarketPlayer,
} from "./fantasycalc-market-source";

import type {
  NflPlayerWeek,
  NflPosition,
} from "./nflverse-player-source";

export const PLAYER_IDENTITY_POLICY = {
  version: "1.0.0",

  exactNameTeamConfidence: 95,

  exactNameConfidence: 85,

  minimumCandidateConfidence: 85,

  allowFuzzyAutomaticMatching: false,

  allowAmbiguousMatching: false,

  officialRulingsEnabled: false,
} as const;

export type NflPlayerIdentity = {
  playerId: string;
  playerName: string;
  position: NflPosition;
  lastRecordedTeam: string;
  season: number;
  latestRecordedWeek: number;
  normalizedName: string;
  positionConflict: boolean;
  nameConflict: boolean;
};

export type MarketPlayerIdentityMatch = {
  marketPlayerId: string;
  marketPlayerName: string;
  position: NflPosition;
  marketTeam: string | null;

  nflversePlayerId: string | null;
  nflversePlayerName: string | null;
  nflverseTeam: string | null;

  sleeperId: string | null;
  espnId: string | null;
  yahooId: string | null;

  status:
    | "matched"
    | "unmatched"
    | "ambiguous";

  method:
    | "exact-name-position-team"
    | "exact-name-position"
    | "none";

  confidence: number;

  candidateIds: string[];

  issues: string[];

  identityVerified: false;

  readyForOfficialValuation: false;
};

export function normalizePlayerName(
  name: string
): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’`]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+(jr|sr|ii|iii|iv|v)$/, "")
    .trim();
}

const TEAM_ALIASES: Record<string, string> = {
  JAC: "JAX",
  JAX: "JAX",

  WSH: "WAS",
  WAS: "WAS",
  WFT: "WAS",

  LA: "LAR",
  LAR: "LAR",

  OAK: "LV",
  LVR: "LV",
  LV: "LV",

  SD: "LAC",
  LAC: "LAC",

  STL: "LAR",

  GB: "GB",
  GNB: "GB",

  KC: "KC",
  KAN: "KC",

  NE: "NE",
  NWE: "NE",

  NO: "NO",
  NOR: "NO",

  SF: "SF",
  SFO: "SF",

  TB: "TB",
  TAM: "TB",
};

const NFL_TEAMS = new Set([
  "ARI",
  "ATL",
  "BAL",
  "BUF",
  "CAR",
  "CHI",
  "CIN",
  "CLE",
  "DAL",
  "DEN",
  "DET",
  "GB",
  "HOU",
  "IND",
  "JAX",
  "KC",
  "LAC",
  "LAR",
  "LV",
  "MIA",
  "MIN",
  "NE",
  "NO",
  "NYG",
  "NYJ",
  "PHI",
  "PIT",
  "SEA",
  "SF",
  "TB",
  "TEN",
  "WAS",
]);

export function normalizeNflTeam(
  team: string | null | undefined
): string | null {
  if (!team) {
    return null;
  }

  const value =
    team.trim().toUpperCase();

  const normalized =
    TEAM_ALIASES[value] ?? value;

  return NFL_TEAMS.has(normalized)
    ? normalized
    : null;
}

export function buildNflPlayerIdentityIndex(
  games: readonly NflPlayerWeek[],
  season: number,
  throughWeek: number
): NflPlayerIdentity[] {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek >
      (season === 2020 ? 17 : 18)
  ) {
    throw new Error(
      "Invalid identity index cutoff."
    );
  }

  const grouped = new Map<
    string,
    NflPlayerWeek[]
  >();

  for (const game of games) {
    if (
      game.season !== season ||
      game.seasonType !== "REG" ||
      game.week > throughWeek
    ) {
      continue;
    }

    if (
      !game.playerId.trim() ||
      !normalizePlayerName(game.playerName)
    ) {
      throw new Error(
        "Invalid NFL player identity."
      );
    }

    const history =
      grouped.get(game.playerId) ?? [];

    history.push(game);

    grouped.set(
      game.playerId,
      history
    );
  }

  return Array.from(
    grouped.entries()
  ).map(([playerId, history]) => {
    const ordered = [...history].sort(
      (a, b) => b.week - a.week
    );

    const latest = ordered[0];

    const normalizedName =
      normalizePlayerName(
        latest.playerName
      );

    return {
      playerId,

      playerName:
        latest.playerName,

      position:
        latest.position,

      lastRecordedTeam:
        latest.team,

      season,

      latestRecordedWeek:
        latest.week,

      normalizedName,

      positionConflict:
        ordered.some(
          game =>
            game.position !==
            latest.position
        ),

      nameConflict:
        ordered.some(
          game =>
            normalizePlayerName(
              game.playerName
            ) !== normalizedName
        ),
    };
  });
}

export function matchMarketPlayerIdentity(
  market: FantasyCalcMarketPlayer,
  identities: readonly NflPlayerIdentity[]
): MarketPlayerIdentityMatch {
  const normalizedName =
    normalizePlayerName(
      market.playerName
    );

  const marketTeam =
    normalizeNflTeam(market.team);

  const issues: string[] = [];

  const base: MarketPlayerIdentityMatch = {
    marketPlayerId:
      market.sourcePlayerId,

    marketPlayerName:
      market.playerName,

    position:
      market.position,

    marketTeam:
      market.team,

    nflversePlayerId: null,

    nflversePlayerName: null,

    nflverseTeam: null,

    sleeperId:
      market.sleeperId,

    espnId:
      market.espnId,

    yahooId:
      market.yahooId,

    status: "unmatched",

    method: "none",

    confidence: 0,

    candidateIds: [],

    issues,

    identityVerified: false,

    readyForOfficialValuation: false,
  };

  if (!normalizedName) {
    issues.push(
      "Invalid normalized market player name."
    );

    return base;
  }

  const candidates = identities.filter(
    player =>
      player.normalizedName ===
        normalizedName &&
      player.position === market.position
  );

  base.candidateIds =
    candidates.map(
      player => player.playerId
    );

  if (candidates.length === 0) {
    issues.push(
      "No exact name and position match."
    );

    return base;
  }

  if (candidates.length > 1) {
    issues.push(
      "Multiple NFL players share the normalized identity."
    );

    return {
      ...base,

      status: "ambiguous",
    };
  }

  const candidate = candidates[0];

  if (
    candidate.positionConflict ||
    candidate.nameConflict
  ) {
    issues.push(
      "Conflicting NFL identity history."
    );

    return {
      ...base,

      status: "ambiguous",
    };
  }

  const nflTeam =
    normalizeNflTeam(
      candidate.lastRecordedTeam
    );

  const teamMatches =
    marketTeam !== null &&
    nflTeam !== null &&
    marketTeam === nflTeam;

  if (!teamMatches) {
    issues.push(
      "Current market team and last recorded NFL team are not confirmed to match."
    );
  }

  issues.push(
    "Player identity has not been independently verified through shared provider IDs."
  );

  return {
    ...base,

    nflversePlayerId:
      candidate.playerId,

    nflversePlayerName:
      candidate.playerName,

    nflverseTeam:
      candidate.lastRecordedTeam,

    status: "matched",

    method: teamMatches
      ? "exact-name-position-team"
      : "exact-name-position",

    confidence: teamMatches
      ? PLAYER_IDENTITY_POLICY
          .exactNameTeamConfidence
      : PLAYER_IDENTITY_POLICY
          .exactNameConfidence,
  };
}

export function buildMarketIdentityMatches(
  marketPlayers:
    readonly FantasyCalcMarketPlayer[],

  identities:
    readonly NflPlayerIdentity[]
) {
  const matches = marketPlayers.map(
    player =>
      matchMarketPlayerIdentity(
        player,
        identities
      )
  );

  const claimedIds =
    new Map<string, number>();

  for (const match of matches) {
    if (
      match.status === "matched" &&
      match.nflversePlayerId
    ) {
      const id =
        match.nflversePlayerId;

      claimedIds.set(
        id,
        (claimedIds.get(id) ?? 0) + 1
      );
    }
  }

  const resolved = matches.map(
    match => {
      if (
        match.nflversePlayerId &&
        (
          claimedIds.get(
            match.nflversePlayerId
          ) ?? 0
        ) > 1
      ) {
        return {
          ...match,

          nflversePlayerId: null,

          nflversePlayerName: null,

          nflverseTeam: null,

          status: "ambiguous" as const,

          method: "none" as const,

          confidence: 0,

          issues: [
            ...match.issues,
            "Multiple market players claim the same NFL identity.",
          ],
        };
      }

      return match;
    }
  );

  const matched = resolved.filter(
    match => match.status === "matched"
  );

  const unmatched = resolved.filter(
    match => match.status === "unmatched"
  );

  const ambiguous = resolved.filter(
    match => match.status === "ambiguous"
  );

  const highConfidence = matched.filter(
    match =>
      match.confidence ===
      PLAYER_IDENTITY_POLICY
        .exactNameTeamConfidence
  );

  return {
    version:
      PLAYER_IDENTITY_POLICY.version,

    totalMarketPlayers:
      marketPlayers.length,

    totalNflIdentities:
      identities.length,

    matchedPlayers:
      matched.length,

    unmatchedPlayers:
      unmatched.length,

    ambiguousPlayers:
      ambiguous.length,

    highConfidenceMatches:
      highConfidence.length,

    matchRate:
      marketPlayers.length > 0
        ? Math.round(
            matched.length /
              marketPlayers.length *
              10000
          ) / 100
        : 0,

    matches: resolved,

    independentlyVerifiedPlayers: 0,

    readyForOfficialValuation: false,

    officialRulingsEnabled: false,
  };
}