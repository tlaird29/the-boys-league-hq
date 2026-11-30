
export type Position =
  "QB" | "RB" | "WR" | "TE";

export type Player = {
  id: string;
  name: string;
  pos: Position;
  team: string;
  value: number;
  projection: number;
};

export type Trade = {
  a: string[];
  b: string[];
};

export type Assessment = {
  rawA: number;
  rawB: number;
  adjustedA: number;
  adjustedB: number;
  packageA: number;
  packageB: number;
  lineupA: number;
  lineupB: number;
  lineupCorrection: number;
  benefitA: number;
  benefitB: number;
  signedGap: number;
  gap: number;
  allowed: boolean;
  riskFlags: string[];
};

export const TRADE_RULES = {
  version: "2.0-demo",
  leagueSize: 10,
  format: "redraft",
  receptionPoints: 1,
  passingTouchdownPoints: 6,
  maximumGap: 25,
  surplusPlayerDiscount: 0.20,
  maximumLineupCorrection: 8,
  lineupCorrectionMultiplier: 0.60,
  maximumPlayersPerSide: 3,
  officialRulingsEnabled: false,
} as const;

export function roundTradeValue(
  value: number
) {
  return Math.round(
    (value + Number.EPSILON) * 100
  ) / 100;
}

export function meetsTradeThreshold(
  gap: number
) {
  return (
    Number.isFinite(gap) &&
    gap >= 0 &&
    roundTradeValue(gap) <=
      TRADE_RULES.maximumGap
  );
}

export function calculatePackageValue(
  values: readonly number[],
  opposingCount: number
) {
  if (
    !Number.isInteger(opposingCount) ||
    opposingCount < 1 ||
    values.length < 1 ||
    values.some(
      value =>
        !Number.isFinite(value) ||
        value < 0
    )
  ) {
    throw new Error(
      "Invalid trade package."
    );
  }

  const sorted =
    [...values].sort((a, b) => b - a);

  const raw =
    sorted.reduce(
      (total, value) => total + value,
      0
    );

  const surplus =
    sorted.slice(opposingCount);

  const discount =
    surplus.reduce(
      (total, value) =>
        total +
        value *
          TRADE_RULES.surplusPlayerDiscount,
      0
    );

  return {
    raw: roundTradeValue(raw),

    adjusted:
      roundTradeValue(raw - discount),

    discount:
      roundTradeValue(discount),
  };
}

export function createTradeEngine(
  players: readonly Player[]
) {
  const index =
    new Map<string, Player>();

  for (const player of players) {
    if (
      !player.id.trim() ||
      index.has(player.id) ||
      !["QB", "RB", "WR", "TE"]
        .includes(player.pos) ||
      !Number.isFinite(player.value) ||
      player.value < 0 ||
      !Number.isFinite(player.projection) ||
      player.projection < 0
    ) {
      throw new Error(
        "Invalid or duplicate player."
      );
    }

    index.set(
      player.id,
      { ...player }
    );
  }

  function player(id: string) {
    const result = index.get(id);

    if (!result) {
      throw new Error(
        `Unknown player: ${id}`
      );
    }

    return result;
  }

  function sum(ids: readonly string[]) {
    return roundTradeValue(
      ids.reduce(
        (total, id) =>
          total + player(id).value,
        0
      )
    );
  }

  function validRoster(
    roster: readonly string[]
  ) {
    return (
      new Set(roster).size ===
        roster.length &&
      roster.every(
        id => index.has(id)
      )
    );
  }

  function validTrade(
    rosterA: readonly string[],
    rosterB: readonly string[],
    trade: Trade
  ) {
    return (
      validRoster(rosterA) &&
      validRoster(rosterB) &&
      !rosterA.some(
        id => rosterB.includes(id)
      ) &&
      trade.a.length >= 1 &&
      trade.b.length >= 1 &&
      trade.a.length <=
        TRADE_RULES.maximumPlayersPerSide &&
      trade.b.length <=
        TRADE_RULES.maximumPlayersPerSide &&
      new Set(trade.a).size ===
        trade.a.length &&
      new Set(trade.b).size ===
        trade.b.length &&
      trade.a.every(
        id => rosterA.includes(id)
      ) &&
      trade.b.every(
        id => rosterB.includes(id)
      )
    );
  }

  function lineup(
    ids: readonly string[]
  ) {
    const available =
      [...new Set(ids)]
        .map(player);

    function best(
      pos: Position,
      count: number
    ) {
      return available
        .filter(p => p.pos === pos)
        .sort(
          (a, b) =>
            b.projection - a.projection
        )
        .slice(0, count);
    }

    const qb = best("QB", 1);
    const rb = best("RB", 2);
    const wr = best("WR", 2);
    const te = best("TE", 1);

    const starters = [
      ...qb,
      ...rb,
      ...wr,
      ...te,
    ];

    const used =
      new Set(
        starters.map(p => p.id)
      );

    const flex =
      available
        .filter(
          p =>
            p.pos !== "QB" &&
            !used.has(p.id)
        )
        .sort(
          (a, b) =>
            b.projection - a.projection
        )[0];

    if (flex) {
      starters.push(flex);
    }

    const missing: string[] = [];

    if (qb.length < 1) {
      missing.push("QB");
    }

    if (rb.length < 2) {
      missing.push(
        `${2 - rb.length} RB`
      );
    }

    if (wr.length < 2) {
      missing.push(
        `${2 - wr.length} WR`
      );
    }

    if (te.length < 1) {
      missing.push("TE");
    }

    if (!flex) {
      missing.push("FLEX");
    }

    return {
      points:
        roundTradeValue(
          starters.reduce(
            (total, p) =>
              total + p.projection,
            0
          )
        ),

      starters:
        starters.map(p => p.id),

      missing,

      filledSlots:
        starters.length,
    };
  }

  function applyTrade(
    rosterA: readonly string[],
    rosterB: readonly string[],
    trade: Trade
  ) {
    if (
      !validTrade(
        rosterA,
        rosterB,
        trade
      )
    ) {
      throw new Error(
        "Invalid trade or roster."
      );
    }

    return {
      afterA: [
        ...rosterA.filter(
          id => !trade.a.includes(id)
        ),
        ...trade.b,
      ],

      afterB: [
        ...rosterB.filter(
          id => !trade.b.includes(id)
        ),
        ...trade.a,
      ],
    };
  }

  function evaluate(
    rosterA: readonly string[],
    rosterB: readonly string[],
    trade: Trade
  ): Assessment {
    const { afterA, afterB } =
      applyTrade(
        rosterA,
        rosterB,
        trade
      );

    const a =
      calculatePackageValue(
        trade.a.map(
          id => player(id).value
        ),
        trade.b.length
      );

    const b =
      calculatePackageValue(
        trade.b.map(
          id => player(id).value
        ),
        trade.a.length
      );

    const beforeLineupA =
      lineup(rosterA);

    const beforeLineupB =
      lineup(rosterB);

    const afterLineupA =
      lineup(afterA);

    const afterLineupB =
      lineup(afterB);

    const lineupA =
      roundTradeValue(
        afterLineupA.points -
        beforeLineupA.points
      );

    const lineupB =
      roundTradeValue(
        afterLineupB.points -
        beforeLineupB.points
      );

    const correction =
      roundTradeValue(
        Math.max(
          -TRADE_RULES.maximumLineupCorrection,
          Math.min(
            TRADE_RULES.maximumLineupCorrection,
            (lineupA - lineupB) *
              TRADE_RULES.lineupCorrectionMultiplier
          )
        )
      );

    // Positive means Team A sends
    // more adjusted trade value.
    //
    // A positive lineup correction
    // favors Team A, so subtract it.
    // A negative correction favors
    // Team B and increases the gap
    // when Team A already sends more.

    const signedGap =
      roundTradeValue(
        a.adjusted -
        b.adjusted -
        correction
      );

    const gap =
      roundTradeValue(
        Math.abs(signedGap)
      );

    const riskFlags: string[] = [];

    if (
      afterLineupA.filledSlots <
      beforeLineupA.filledSlots
    ) {
      riskFlags.push(
        "Team A loses starting-lineup coverage."
      );
    }

    if (
      afterLineupB.filledSlots <
      beforeLineupB.filledSlots
    ) {
      riskFlags.push(
        "Team B loses starting-lineup coverage."
      );
    }

    if (
      lineupA <= -5 &&
      lineupB >= 5
    ) {
      riskFlags.push(
        "Team A loses substantial modeled " +
        "production while Team B improves."
      );
    }

    if (
      lineupB <= -5 &&
      lineupA >= 5
    ) {
      riskFlags.push(
        "Team B loses substantial modeled " +
        "production while Team A improves."
      );
    }

    if (
      a.adjusted - b.adjusted > 15 &&
      lineupA < -3
    ) {
      riskFlags.push(
        "Team A gives up more adjusted " +
        "value and loses lineup production."
      );
    }

    if (
      b.adjusted - a.adjusted > 15 &&
      lineupB < -3
    ) {
      riskFlags.push(
        "Team B gives up more adjusted " +
        "value and loses lineup production."
      );
    }

    if (
      !meetsTradeThreshold(gap)
    ) {
      riskFlags.push(
        "Trade exceeds the league's " +
        "25-point separation threshold."
      );
    }

    return {
      rawA: a.raw,
      rawB: b.raw,

      adjustedA: a.adjusted,
      adjustedB: b.adjusted,

      packageA: a.discount,
      packageB: b.discount,

      lineupA,
      lineupB,

      lineupCorrection:
        correction,

      benefitA: lineupA,
      benefitB: lineupB,

      signedGap,
      gap,

      allowed:
        meetsTradeThreshold(gap),

      riskFlags,
    };
  }

  return {
    sum,
    lineup,
    validTrade,
    applyTrade,
    evaluate,
  };
}
