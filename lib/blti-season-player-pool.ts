
import type {
  BltiPosition,
} from "./blti-absolute-policy";

export type BltiYahooPoolPlayer = {
  yahooPlayerKey: string;
  yahooPlayerId: string;
  season: number;
  name: string;
  nflTeam: string;
  eligiblePositions: string[];
  primaryPosition: string;
  rookie: boolean | null;
  eligible: boolean;
  identityVerified: boolean;
};

export type BltiYahooPoolInput = {
  season: number;
  leagueKey: string;
  retrievedAt: string;
  expectedPlayerCount: number;
  paginationComplete: boolean;
  sourceAuthorized: boolean;
  leagueVerified: boolean;
  players: readonly BltiYahooPoolPlayer[];
};

export type BltiSeasonPlayer = {
  playerId: string;
  yahooPlayerKey: string;
  season: number;
  name: string;
  nflTeam: string;
  position: BltiPosition;
  rookie: boolean | null;
  identityVerified: true;
};

const supportedPositions =
  new Set(["QB", "RB", "WR", "TE"]);

export function reconcileBltiSeasonPool(
  input: BltiYahooPoolInput,
  now = Date.now()
) {

  const issues: string[] = [];

  const players: BltiSeasonPlayer[] = [];

  const identities = new Set<string>();

  const keys = new Set<string>();

  const retrievedAt =
    Date.parse(input.retrievedAt);

  if (
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100 ||
    !input.leagueKey.trim() ||
    !input.sourceAuthorized ||
    !input.leagueVerified ||
    !input.paginationComplete ||
    !Number.isInteger(
      input.expectedPlayerCount
    ) ||
    input.expectedPlayerCount <= 0 ||
    input.players.length !==
      input.expectedPlayerCount ||
    !Number.isFinite(retrievedAt) ||
    retrievedAt > now ||
    now - retrievedAt > 48 * 3600000
  ) {
    issues.push(
      "Current-season Yahoo pool is incomplete, stale or unverified."
    );
  }

  for (const row of input.players) {

    const id =
      row.yahooPlayerId.trim();

    const key =
      row.yahooPlayerKey.trim();

    if (
      !id ||
      !key ||
      identities.has(id) ||
      keys.has(key) ||
      row.season !== input.season
    ) {
      issues.push(
        "Invalid, duplicate or cross-season player identity."
      );
      continue;
    }

    identities.add(id);
    keys.add(key);

    if (!row.eligible) {
      continue;
    }

    if (
      !supportedPositions.has(
        row.primaryPosition
      )
    ) {
      continue;
    }

    if (
      !row.identityVerified ||
      !row.name.trim() ||
      !row.eligiblePositions.includes(
        row.primaryPosition
      )
    ) {
      issues.push(
        `Unverified player: ${id}.`
      );
      continue;
    }

    players.push({
      playerId: id,
      yahooPlayerKey: key,
      season: input.season,
      name: row.name.trim(),
      nflTeam: row.nflTeam,
      position:
        row.primaryPosition as BltiPosition,
      rookie: row.rookie,
      identityVerified: true,
    });
  }

  if (players.length === 0) {
    issues.push(
      "No eligible offensive players."
    );
  }

  const ready =
    issues.length === 0;

  return {
    status:
      ready
        ? "ready" as const
        : "blocked" as const,

    season: input.season,

    leagueKey: input.leagueKey,

    totalYahooPlayers:
      input.players.length,

    eligiblePlayers:
      ready ? players.length : 0,

    rookies:
      ready
        ? players.filter(
            player => player.rookie === true
          ).length
        : 0,

    unknownRookieStatus:
      ready
        ? players.filter(
            player => player.rookie === null
          ).length
        : 0,

    players:
      ready ? players : [],

    issues:
      [...new Set(issues)],

    previousSeasonGradesReused: false,

    officialRulingsEnabled: false,
  };
}
