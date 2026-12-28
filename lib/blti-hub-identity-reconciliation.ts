
import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

import type {
  VerifiedBltiIdentity,
} from "./blti-hub-valuation-integration";

export const BLTI_IDENTITY_POLICY = Object.freeze({
  version: "1.0.0",
  maximumCatalogAgeHours: 48,
  nameMatchingEnabled: false,
  fuzzyMatchingEnabled: false,
  previousSeasonCarryover: false,
  officialRulingsEnabled: false,
});

export function normalizeYahooPlayerIdentity(
  value: string
): string | null {
  const id = value.trim();

  if (/^[1-9]\d*$/.test(id)) {
    return id;
  }

  const match =
    id.match(/^\d+\.p\.([1-9]\d*)$/);

  return match?.[1] ?? null;
}

export function reconcileBltiHubIdentities(
  input: {
    snapshot: BltiUnifiedSnapshot;
    catalog: readonly StandalonePlayer[];
    catalogRetrievedAt: string;
    expectedSeason: number;
    expectedLeagueKey?: string;
    authorized: boolean;
    now?: number;
  }
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    identities: [] as VerifiedBltiIdentity[],
    unresolvedRosteredIds: [] as string[],
    officialRulingsEnabled: false,
  });

  const now = input.now ?? Date.now();

  const age =
    (now - Date.parse(input.catalogRetrievedAt))
    / 3600000;

  const snapshotAge =
    (now - Date.parse(input.snapshot.calculatedAt))
    / 3600000;

  if (
    !input.authorized ||
    !input.snapshot.sourceAuthorized ||
    !input.snapshot.publicationAuthorized ||
    !input.snapshot.rosterOwnershipVerified ||
    input.snapshot.season !== input.expectedSeason ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > BLTI_IDENTITY_POLICY.maximumCatalogAgeHours ||
    !Number.isFinite(snapshotAge) ||
    snapshotAge < 0 ||
    snapshotAge > 48
  ) {
    return unavailable(
      "Authorized current-season identity evidence is required."
    );
  }

  // A production caller supplies its independently configured league key.
  // Validate the complete ownership graph before reconciling player IDs.
  const leagueKey = input.expectedLeagueKey;
  const game = leagueKey?.match(/^([1-9]\d*)\.l\.[1-9]\d*$/)?.[1];
  const rosterIds = new Set<string>();
  const teamIds = new Set<string>();
  const canonicalYahooIds = new Set<string>();

  if (
    (leagueKey !== undefined &&
      (!game || input.snapshot.leagueKey !== leagueKey)) ||
    input.snapshot.teams.length !== 10
  ) {
    return unavailable("League identity or ten-team coverage is invalid.");
  }

  const leaguePlayers = new Set<string>();
  for (const player of input.snapshot.players) {
    const yahooId = normalizeYahooPlayerIdentity(player.id);
    if (
      player.season !== input.expectedSeason ||
      leaguePlayers.has(player.id) ||
      (game && (!yahooId || player.id !== `${game}.p.${yahooId}`)) ||
      (yahooId && canonicalYahooIds.has(yahooId))
    ) {
      return unavailable("Duplicate or cross-season Yahoo player identity.");
    }
    leaguePlayers.add(player.id);
    if (yahooId) canonicalYahooIds.add(yahooId);
  }

  for (const team of input.snapshot.teams) {
    const teamNumber = leagueKey && team.id.startsWith(leagueKey + ".t.")
      ? team.id.slice(leagueKey.length + 3)
      : "";
    if (
      !team.id.trim() || !team.name.trim() ||
      teamIds.has(team.id) || team.playerIds.length === 0 ||
      (game && !/^[1-9]\d*$/.test(teamNumber))
    ) {
      return unavailable("Invalid or cross-league team identity.");
    }
    teamIds.add(team.id);
    for (const id of team.playerIds) {
      if (!leaguePlayers.has(id) || rosterIds.has(id)) {
        return unavailable("Missing or conflicting roster ownership.");
      }
      rosterIds.add(id);
    }
  }

  const byYahooId =
    new Map<string, StandalonePlayer>();

  const ambiguousIds = new Set<string>();
  const catalogIds = new Set<string>();

  for (const player of input.catalog) {
    if (
      player.source !== "sleeper" ||
      !player.id.trim() ||
      catalogIds.has(player.id)
    ) {
      return unavailable(
        "Invalid or duplicate catalog identity."
      );
    }

    catalogIds.add(player.id);

    if (!player.yahooId) continue;

    const yahooId =
      normalizeYahooPlayerIdentity(player.yahooId);

    if (!yahooId) continue;

    if (byYahooId.has(yahooId)) {
      ambiguousIds.add(yahooId);
      continue;
    }

    byYahooId.set(yahooId, player);
  }

  const rosteredIds = new Set(
    input.snapshot.teams.flatMap(
      team => team.playerIds
    )
  );

  const leagueIds = new Set<string>();
  const usedValuationIds = new Set<string>();

  const identities: VerifiedBltiIdentity[] = [];

  for (const player of input.snapshot.players) {
    if (leagueIds.has(player.id)) {
      return unavailable(
        "Duplicate league player identity."
      );
    }

    leagueIds.add(player.id);

    const yahooId =
      normalizeYahooPlayerIdentity(player.id);

    if (
      !yahooId ||
      ambiguousIds.has(yahooId)
    ) {
      continue;
    }

    const matched = byYahooId.get(yahooId);

    if (
      !matched ||
      matched.position !== player.position
    ) {
      continue;
    }

    if (usedValuationIds.has(matched.id)) {
      return unavailable(
        "Conflicting cross-provider player identity."
      );
    }

    usedValuationIds.add(matched.id);

    identities.push({
      leaguePlayerId: player.id,
      valuationPlayerId: matched.id,
      verified: true,
    });
  }

  const matchedLeagueIds = new Set(
    identities.map(
      identity => identity.leaguePlayerId
    )
  );

  const unresolvedRosteredIds =
    [...rosteredIds].filter(
      id => !matchedLeagueIds.has(id)
    );

  return {
    status:
      unresolvedRosteredIds.length === 0 &&
      identities.length > 0
        ? "ready" as const
        : "incomplete" as const,

    reason:
      unresolvedRosteredIds.length > 0
        ? "Some rostered players lack exact identity matches."
        : identities.length === 0
          ? "No exact identity matches were found."
          : null,

    identities,
    unresolvedRosteredIds,

    officialRulingsEnabled: false,
  };
}
