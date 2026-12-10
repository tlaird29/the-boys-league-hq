import {
  evaluateWebsiteTrade,
  type WebsiteTradePlayer,
} from "./blti-website-trade";

import type {
  ExperimentalTeam,
} from "./blti-experimental-team-trade";

export function recommendExperimentalTrades(
  players: readonly WebsiteTradePlayer[],
  teamA: ExperimentalTeam,
  teamB: ExperimentalTeam,
  sideA: readonly string[],
  sideB: readonly string[],
  calculatedAt: string,
  now = Date.now()
) {
  const index = new Map(
    players.map(player => [
      player.id,
      player,
    ])
  );

  const ownership = [
    ...teamA.playerIds,
    ...teamB.playerIds,
  ];

  if (
    teamA.id === teamB.id ||
    new Set(ownership).size !== ownership.length ||
    ownership.some(id => !index.has(id)) ||
    sideA.some(id =>
      !teamA.playerIds.includes(id)
    ) ||
    sideB.some(id =>
      !teamB.playerIds.includes(id)
    )
  ) {
    return [];
  }

  const original = evaluateWebsiteTrade(
    players,
    sideA,
    sideB,
    calculatedAt,
    now
  );

  if (
    original.status !== "calculated" ||
    !original.assessment ||
    original.assessment.withinThreshold
  ) {
    return [];
  }

  const originalGap =
    original.assessment.gap;

  const selected = new Set([
    ...sideA,
    ...sideB,
  ]);

  type Suggestion = {
    description: string;
    a: string[];
    b: string[];
    gap: number;
    improvement: number;
    withinThreshold: boolean;
    officialRulingsEnabled: false;
  };

  const suggestions: Suggestion[] = [];

  const seen = new Set<string>();

  function consider(
    a: string[],
    b: string[],
    description: string
  ) {
    const key = JSON.stringify([
      [...a].sort(),
      [...b].sort(),
    ]);

    if (seen.has(key)) return;

    seen.add(key);

    const result =
      evaluateWebsiteTrade(
        players,
        a,
        b,
        calculatedAt,
        now
      );

    if (
      result.status !== "calculated" ||
      !result.assessment ||
      result.assessment.gap >= originalGap
    ) {
      return;
    }

    suggestions.push({
      description,
      a,
      b,
      gap: result.assessment.gap,

      improvement: Math.round(
        (
          originalGap -
          result.assessment.gap
        ) * 10
      ) / 10,

      withinThreshold:
        result.assessment.withinThreshold,

      officialRulingsEnabled: false,
    });
  }

  for (const side of ["a", "b"] as const) {
    const team =
      side === "a" ? teamA : teamB;

    const outgoing =
      side === "a" ? sideA : sideB;

    const candidates = team.playerIds
      .filter(id =>
        !selected.has(id) &&
        typeof index.get(id)?.grade ===
          "number"
      );

    function submit(
      replacement: string[],
      description: string
    ) {
      consider(
        side === "a"
          ? replacement
          : [...sideA],

        side === "b"
          ? replacement
          : [...sideB],

        description
      );
    }

    for (const id of candidates) {
      const name =
        index.get(id)!.name;

      if (outgoing.length < 3) {
        submit(
          [...outgoing, id],
          `${team.name} adds ${name}.`
        );
      }

      for (const oldId of outgoing) {
        submit(
          outgoing.map(current =>
            current === oldId
              ? id
              : current
          ),

          `${team.name} replaces ${
            index.get(oldId)!.name
          } with ${name}.`
        );
      }
    }

    if (outgoing.length > 1) {
      for (const id of outgoing) {
        submit(
          outgoing.filter(
            current => current !== id
          ),

          `${team.name} removes ${
            index.get(id)!.name
          }.`
        );
      }
    }
  }

  return suggestions
    .sort((a, b) =>
      Number(b.withinThreshold) -
        Number(a.withinThreshold) ||
      a.gap - b.gap
    )
    .slice(0, 5);
}