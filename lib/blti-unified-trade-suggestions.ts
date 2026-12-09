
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

    const signature =
      key(trade);

    if (seen.has(signature)) {

      return;
    }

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

    const assessment =
      result.assessment;

    if (

      !assessment.withinThreshold ||

      assessment.gap >= originalGap

    ) {

      return;
    }

    const improvement =

      originalGap -
      assessment.gap;

    const lineupPenalty =

      Math.max(

        0,

        -(assessment.lineupA ?? 0)

      ) +

      Math.max(

        0,

        -(assessment.lineupB ?? 0)
      );

    const score =

      improvement -

      lineupPenalty * 0.5 -

      assessment.warnings.length * 2 -

      (assessment.provisional ? 5 : 0);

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

    const packageIds =
      input.trade[side];

    const label =

      side === "a"

        ? "Team A"

        : "Team B";

    const alternatives =

      roster.filter(

        id => !packageIds.includes(id)
      );

    for (const id of alternatives) {

      if (packageIds.length < 3) {

        consider(

          {

            ...input.trade,

            [side]: [

              ...packageIds,

              id,
            ],
          },

          `${label} adds ${name(id)}.`
        );
      }

      for (const removed of packageIds) {

        consider(

          {

            ...input.trade,

            [side]:

              packageIds.map(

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

            [side]:

              packageIds.filter(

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
