import {
  evaluateBltiUnifiedTrade,
  type BltiUnifiedTradeInput,
} from "./blti-unified-trade-engine";

import type {
  Trade,
} from "./trade-engine";

export type BltiTradeSuggestion = {
  trade: Trade;
  description: string;
  gap: number;
  improvement: number;
  withinThreshold: boolean;
  lineupA: number | null;
  lineupB: number | null;
  warnings: string[];
  score: number;
};

export function suggestBltiUnifiedTrades(
  input: BltiUnifiedTradeInput,
  limit = 3
): BltiTradeSuggestion[] {
  const original =
    evaluateBltiUnifiedTrade(input);

  if (
    original.status !== "calculated" ||
    !original.assessment
  ) {
    return [];
  }

  const originalGap =
    original.assessment.gap;

  const index = new Map(
    input.players.map(
      player => [player.id, player]
    )
  );

  const suggestions:
    BltiTradeSuggestion[] = [];

  const seen = new Set<string>();

  function key(trade: Trade) {
    return JSON.stringify([
      [...trade.a].sort(),
      [...trade.b].sort(),
    ]);
  }

  seen.add(key(input.trade));

  function name(id: string) {
    return index.get(id)?.name ?? id;
  }

  function consider(
    trade: Trade,
    description: string
  ) {
    const signature = key(trade);

    if (seen.has(signature)) return;

    seen.add(signature);

    const result =
      evaluateBltiUnifiedTrade({
        ...input,
        trade,
      });

    if (
      result.status !== "calculated" ||
      !result.assessment
    ) {
      return;
    }

    const assessment = result.assessment;

    if (
      !assessment.withinThreshold ||
      assessment.gap >= originalGap
    ) {
      return;
    }

    const improvement =
      Math.round(
        (originalGap - assessment.gap) * 10
      ) / 10;

    const rosterWarnings =
      assessment.warnings.filter(
        warning =>
          warning.includes("coverage") ||
          warning.includes("sacrifices")
      );

    const originalRosterWarnings =
      original.assessment!.warnings.filter(
        warning =>
          warning.includes("coverage") ||
          warning.includes("sacrifices")
      );

    const introducesRosterRisk =
      rosterWarnings.some(
        warning =>
          !originalRosterWarnings.includes(
            warning
          )
      );

    if (introducesRosterRisk) {
      return;
    }

    // A smaller numerical gap should not hide a deterioration in a
    // team's known projected production. Rank it below safer options.
    const deterioration = (next: number | null, before: number | null) =>
      next !== null && before !== null
        ? Math.max(0, Math.min(0, before) - next)
        : 0;

    const deteriorationPenalty =
      deterioration(assessment.lineupA, original.assessment!.lineupA) +
      deterioration(assessment.lineupB, original.assessment!.lineupB);

    const lineupPenalty =
      Math.max(0, -(assessment.lineupA ?? 0)) +
      Math.max(0, -(assessment.lineupB ?? 0));

    const lineupBenefit =
      Math.max(0, assessment.lineupA ?? 0) +
      Math.max(0, assessment.lineupB ?? 0);

    const unknownLineups =
      Number(assessment.lineupA === null) +
      Number(assessment.lineupB === null);

    const score =
      improvement -
      lineupPenalty * 1.5 -
      deteriorationPenalty * 2 +
      Math.min(5, lineupBenefit * 0.25) -
      rosterWarnings.length * 5 -
      unknownLineups * 2 -
      (assessment.provisional ? 3 : 0) -
      (Math.abs(assessment.signedGap) > 15 ? 5 : 0);

    suggestions.push({
      trade,
      description,
      gap: assessment.gap,
      improvement,
      withinThreshold:
        assessment.withinThreshold,
      lineupA: assessment.lineupA,
      lineupB: assessment.lineupB,
      warnings: assessment.warnings,
      score,
    });
  }

  for (const side of ["a", "b"] as const) {
    const roster =
      side === "a"
        ? input.rosterA
        : input.rosterB;

    const packageIds = input.trade[side];

    const label =
      side === "a" ? "Team A" : "Team B";

    const alternatives = roster.filter(id => {
      const player = index.get(id);

      return (
        !packageIds.includes(id) &&
        !!player &&
        player.grade !== null &&
        Number.isFinite(player.grade) &&
        player.grade > 0 &&
        player.confidence !== "unavailable"
      );
    });

    for (const id of alternatives) {
      if (packageIds.length < 3) {
        consider(
          {
            ...input.trade,
            [side]: [...packageIds, id],
          },
          `${label} adds ${name(id)}.`
        );
      }

      for (const removed of packageIds) {
        consider(
          {
            ...input.trade,

            [side]: packageIds.map(
              current =>
                current === removed
                  ? id
                  : current
            ),
          },
          `${label} replaces ${name(removed)} with ${name(id)}.`
        );
      }
    }

    if (packageIds.length > 1) {
      for (const id of packageIds) {
        consider(
          {
            ...input.trade,

            [side]: packageIds.filter(
              current => current !== id
            ),
          },
          `${label} removes ${name(id)}.`
        );
      }
    }
  }

  const maximum =
    Number.isFinite(limit)
      ? Math.max(
          1,
          Math.min(10, Math.floor(limit))
        )
      : 3;

  return suggestions
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.gap - b.gap ||
        a.description.localeCompare(
          b.description
        )
    )
    .slice(0, maximum);
}
