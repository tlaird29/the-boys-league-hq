
import {

  createTradeEngine,

  type Player,

  type Trade,

} from "./trade-engine";

import {

  BLTI_ABSOLUTE_POLICY,

  roundBltiGrade,

  validBltiGrade,

} from "./blti-absolute-policy";

import type {

  BltiAbsoluteValuation,

} from "./blti-absolute-valuation";

export type BltiTradePlayer = {

  player: Player;

  valuation: BltiAbsoluteValuation;
};

export type BltiReplacementEvidence = {

  verified: boolean;

  season: number;

  availablePlayerGrades: number[];
};

export type BltiTradeInput = {

  season: number;

  players: readonly BltiTradePlayer[];

  rosterA: string[];

  rosterB: string[];

  trade: Trade;

  replacement: BltiReplacementEvidence;
};

export function classifyBltiTradeGap(
  gap: number
): string {

  if (gap <= 5)
    return "Extremely balanced";

  if (gap <= 10)
    return "Fair trade";

  if (gap <= 15)
    return "Reasonable advantage";

  if (gap <= 20)
    return "Noticeable advantage";

  if (gap <= 25)
    return "Significant advantage";

  return "Excessively unbalanced";
}

export function evaluateBltiAbsoluteTrade(

  input: BltiTradeInput

) {

  const unavailable = (
    reason: string
  ) => ({

    status: "unavailable" as const,

    assessment: null,

    reason,

    officialRuling: null,

    officialRulingsEnabled: false as const,
  });

  const index = new Map<

    string,

    BltiTradePlayer

  >();

  for (const item of input.players) {

    if (index.has(item.player.id)) {

      return unavailable(
        "Duplicate player identity."
      );
    }

    index.set(item.player.id, item);
  }

  const rosterIds = [

    ...input.rosterA,

    ...input.rosterB,
  ];

  if (

    new Set(rosterIds).size !==
      rosterIds.length

  ) {

    return unavailable(
      "Invalid or overlapping rosters."
    );
  }

  const players: Player[] = [];

  for (const id of rosterIds) {

    const item = index.get(id);

    if (

      !item ||

      item.valuation.playerId !== id ||

      item.valuation.season !==
        input.season ||

      item.valuation.formulaVersion !==
        BLTI_ABSOLUTE_POLICY.version ||

      item.valuation.status !==
        "calculated" ||

      !validBltiGrade(
        item.valuation.grade
      )

    ) {

      return unavailable(
        "A roster player lacks a compatible current-season valuation."
      );
    }

    players.push({

      ...item.player,

      value: item.valuation.grade,
    });
  }

  try {

    const engine =
      createTradeEngine(players);

    if (

      !engine.validTrade(

        input.rosterA,

        input.rosterB,

        input.trade
      )

    ) {

      return unavailable(
        "Invalid trade package."
      );
    }

    const unequal =

      input.trade.a.length !==
      input.trade.b.length;

    const replacement =
      input.replacement;

    if (

      unequal &&

      (

        !replacement.verified ||

        replacement.season !==
          input.season ||

        replacement.availablePlayerGrades
          .length === 0 ||

        replacement.availablePlayerGrades
          .some(
            grade => !validBltiGrade(grade)
          )
      )

    ) {

      return unavailable(
        "Verified waiver replacement values are required."
      );
    }

    const rawA =
      engine.sum(input.trade.a);

    const rawB =
      engine.sum(input.trade.b);

    const openSlotsA = Math.max(

      0,

      input.trade.a.length -
        input.trade.b.length
    );

    const openSlotsB = Math.max(

      0,

      input.trade.b.length -
        input.trade.a.length
    );

    const waiverGrades =

      [
        ...replacement.availablePlayerGrades,
      ].sort((a, b) => b - a);

    const replacementValue = (
      slots: number
    ) =>

      waiverGrades
        .slice(0, slots)
        .reduce(
          (sum, grade) => sum + grade,
          0
        );

    if (

      unequal &&

      waiverGrades.length <
        Math.max(openSlotsA, openSlotsB)

    ) {

      return unavailable(
        "Insufficient waiver replacement coverage."
      );
    }

    // A side sending more players
    // receives fewer players and gains
    // roster space. Add replacement
    // value to what that side receives.

    const adjustmentA =
      replacementValue(openSlotsB);

    const adjustmentB =
      replacementValue(openSlotsA);

    const adjustedA =
      roundBltiGrade(rawA + adjustmentA);

    const adjustedB =
      roundBltiGrade(rawB + adjustmentB);

    const signedGap =

      roundBltiGrade(
        adjustedA - adjustedB
      );

    const gap =
      roundBltiGrade(
        Math.abs(signedGap)
      );

    const withinThreshold =

      gap <=
        BLTI_ABSOLUTE_POLICY
          .maximumTradeGap;

    const after = engine.applyTrade(

      input.rosterA,

      input.rosterB,

      input.trade
    );

    const beforeA =
      engine.lineup(input.rosterA);

    const beforeB =
      engine.lineup(input.rosterB);

    const afterA =
      engine.lineup(after.afterA);

    const afterB =
      engine.lineup(after.afterB);

    const lineupA = roundBltiGrade(

      afterA.points - beforeA.points
    );

    const lineupB = roundBltiGrade(

      afterB.points - beforeB.points
    );

    const warnings: string[] = [];

    if (

      afterA.filledSlots <
        beforeA.filledSlots

    ) {

      warnings.push(
        "Team A loses starting-lineup coverage."
      );
    }

    if (

      afterB.filledSlots <
        beforeB.filledSlots

    ) {

      warnings.push(
        "Team B loses starting-lineup coverage."
      );
    }

    if (

      signedGap > 15 &&
      lineupA < -3

    ) {

      warnings.push(
        "Team A sacrifices both trade value and projected lineup production."
      );
    }

    if (

      signedGap < -15 &&
      lineupB < -3

    ) {

      warnings.push(
        "Team B sacrifices both trade value and projected lineup production."
      );
    }

    const provisional = [

      ...input.trade.a,

      ...input.trade.b,

    ].some(

      id =>

        index.get(id)?.valuation
          .confidence !== "corroborated"
    );

    if (provisional) {

      warnings.push(
        "One or more traded players have provisional valuations."
      );
    }

    const goodFaith =

      !withinThreshold

        ? "Outside numerical trade limit"

        : warnings.length > 0

          ? "Additional roster context recommended"

          : lineupA >= 0 &&
            lineupB >= 0

            ? "Both teams have a plausible competitive benefit"

            : "Reasonable negotiation within league rules";

    return {

      status: "calculated" as const,

      reason: null,

      assessment: {

        rawA: roundBltiGrade(rawA),

        rawB: roundBltiGrade(rawB),

        adjustedA,

        adjustedB,

        replacementAdjustmentA:
          roundBltiGrade(adjustmentA),

        replacementAdjustmentB:
          roundBltiGrade(adjustmentB),

        signedGap,

        gap,

        withinThreshold,

        classification:
          classifyBltiTradeGap(gap),

        lineupA,

        lineupB,

        goodFaith,

        warnings,

        provisional,

        lineupCorrection: 0,

        surplusPlayerDiscount: 0,
      },

      officialRuling: null,

      officialRulingsEnabled: false as const,
    };

  } catch {

    return unavailable(
      "Trade evaluation could not be completed."
    );
  }
}
