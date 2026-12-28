
import {
  authorizedBltiProvider,
  BLTI_PROVIDER_REGISTRY,
  BLTI_REQUIRED_AUTHORIZED_MARKET_SOURCES,
  type BltiProvider,
} from "./blti-provider-registry";

export type BltiMarketObservation = {
  playerId: string;
  season: number;
  source: string;
  independenceGroup: string;
  observedAt: string;
  format: "redraft" | "dynasty";
  receptionPoints: number;
  passingTouchdownPoints: number;
  leagueSize: number;
  rank: number;
};

export function medianBltiRank(
  values: readonly number[]
): number | null {

  if (
    values.length === 0 ||
    values.some(
      value =>
        !Number.isFinite(value) ||
        value <= 0
    )
  ) {
    return null;
  }

  const sorted =
    [...values].sort((a, b) => a - b);

  const middle =
    Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (
        sorted[middle - 1] +
        sorted[middle]
      ) / 2;
}

export function buildBltiMarketConsensus(
  playerId: string,
  season: number,
  observations:
    readonly BltiMarketObservation[],
  registry:
    readonly BltiProvider[] =
      BLTI_PROVIDER_REGISTRY,
  now = Date.now()
) {

  const groups =
    new Map<
      string,
      BltiMarketObservation
    >();

  const conflicts =
    new Set<string>();

  for (const row of observations) {

    if (
      !Number.isFinite(now) ||
      row.playerId !== playerId ||
      row.season !== season ||
      row.format !== "redraft" ||
      row.receptionPoints !== 1 ||
      row.passingTouchdownPoints !== 6 ||
      row.leagueSize !== 10 ||
      !Number.isInteger(row.rank) ||
      row.rank < 1
    ) {
      continue;
    }

    const provider =
      authorizedBltiProvider(
        row.source,
        "market",
        registry
      );

    if (
      !provider ||
      provider.independenceGroup !==
        row.independenceGroup
    ) {
      continue;
    }

    const timestamp =
      Date.parse(row.observedAt);

    if (
      !Number.isFinite(timestamp) ||
      timestamp > now ||
      now - timestamp >
        48 * 3600000
    ) {
      continue;
    }

    const group =
      provider.independenceGroup;

    const existing =
      groups.get(group);

    if (!existing) {
      groups.set(group, row);
      continue;
    }

    const previous =
      Date.parse(existing.observedAt);

    if (timestamp > previous) {
      groups.set(group, row);
      conflicts.delete(group);
    } else if (
      timestamp === previous &&
      row.rank !== existing.rank
    ) {
      conflicts.add(group);
    }
  }

  for (const group of conflicts) {
    groups.delete(group);
  }

  const accepted =
    [...groups.values()];

  const independentSources =
    accepted.length;

  const rank =
    independentSources >= BLTI_REQUIRED_AUTHORIZED_MARKET_SOURCES
      ? medianBltiRank(
          accepted.map(row => row.rank)
        )
      : null;

  return {
    playerId,
    season,
    rank,
    independentSources,

    confidence:
      rank !== null
        ? "corroborated" as const
        : "unavailable" as const,

    sources:
      accepted.map(row => row.source),

    conflictingGroups:
      [...conflicts],

    officialRulingsEnabled: false,
  };
}
