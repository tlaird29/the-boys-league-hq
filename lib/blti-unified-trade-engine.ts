import {
  roundBltiGrade,
  validBltiGrade,
  BLTI_ABSOLUTE_POLICY,
} from "./blti-absolute-policy";

import {
  BLTI_SPECIAL_TEAMS_POLICY,
  isBltiSpecialPosition,
} from "./blti-special-teams-policy";

import {
  optimizeBltiFullLineup,
  type BltiLineupSettings,
} from "./blti-full-lineup";

import {
  classifyBltiTradeGap,
} from "./blti-absolute-trade-engine";

import type {
  BltiUnifiedPlayer,
} from "./blti-unified-pipeline";

import type {
  Trade,
} from "./trade-engine";

export const BLTI_FINAL_TRADE_POLICY = {
  maximumTradeGap: 25,
  maximumPlayersPerSide: 3,
  surplusPlayerDiscount: 0.20,
  waiverAdditionValuesEnabled: false,
  lineupCorrectionEnabled: false,
  officialRulingsEnabled: false,
} as const;

export type BltiUnifiedTradeInput = {
  season: number;
  snapshotId: string;
  calculatedAt: string;
  players: readonly BltiUnifiedPlayer[];
  rosterA: string[];
  rosterB: string[];
  allRosteredPlayerIds: string[];
  rosterOwnershipVerified: boolean;
  lineupSettings: BltiLineupSettings;
  lineupSettingsVerified: boolean;
  waiverPlayerIds: string[];
  waiverPoolVerified: boolean;
  trade: Trade;
  now?: number;
};

export function calculateBltiPackageValue(
  grades: readonly number[],
  opposingPlayerCount: number
) {
  if (
    grades.length < 1 ||
    grades.length > 3 ||
    !Number.isInteger(opposingPlayerCount) ||
    opposingPlayerCount < 1 ||
    opposingPlayerCount > 3 ||
    grades.some(grade => !validBltiGrade(grade))
  ) {
    throw new Error("Invalid trade package.");
  }

  const sorted = [...grades].sort(
    (a, b) => b - a
  );

  const raw = roundBltiGrade(
    sorted.reduce(
      (sum, grade) => sum + grade,
      0
    )
  );

  const discount = roundBltiGrade(
    sorted
      .slice(opposingPlayerCount)
      .reduce(
        (sum, grade) =>
          sum +
          grade *
          BLTI_FINAL_TRADE_POLICY
            .surplusPlayerDiscount,
        0
      )
  );

  return {
    raw,
    discount,
    adjusted: roundBltiGrade(raw - discount),
  };
}

export function evaluateBltiUnifiedTrade(
  input: BltiUnifiedTradeInput
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    assessment: null,
    reason,
    officialRuling: null,
    officialRulingsEnabled: false,
  });

  const now = input.now ?? Date.now();

  const age =
    (now - Date.parse(input.calculatedAt)) /
    3600000;

  if (
    !input.snapshotId.trim() ||
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100 ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > 48 ||
    input.rosterOwnershipVerified !== true
  ) {
    return unavailable(
      "Current valuation or league roster evidence is unverified."
    );
  }

  const index =
    new Map<string, BltiUnifiedPlayer>();

  for (const player of input.players) {
    if (
      !player.id.trim() ||
      index.has(player.id) ||
      (player.grade !== null && !validBltiGrade(player.grade)) ||
      player.season !== input.season ||
      ![
        "QB", "RB", "WR",
        "TE", "K", "DEF",
      ].includes(player.position)
    ) {
      return unavailable(
        "Invalid player catalog."
      );
    }

    if (
      isBltiSpecialPosition(player.position) &&
      player.grade !== null &&
      player.grade >
        BLTI_SPECIAL_TEAMS_POLICY
          .maximumGrade[player.position]
    ) {
      return unavailable(
        "Special teams grade exceeds its policy limit."
      );
    }

    index.set(player.id, player);
  }

  const rosterIds = [
    ...input.rosterA,
    ...input.rosterB,
  ];

  const allRostered =
    new Set(input.allRosteredPlayerIds);

  const { a, b } = input.trade;

  if (
    allRostered.size !==
      input.allRosteredPlayerIds.length ||
    new Set(rosterIds).size !==
      rosterIds.length ||
    input.rosterA.length === 0 ||
    input.rosterB.length === 0 ||
    input.allRosteredPlayerIds.some(id => !index.has(id)) ||
    rosterIds.some(
      id => !allRostered.has(id)
    ) ||
    a.length < 1 ||
    b.length < 1 ||
    a.length >
      BLTI_ABSOLUTE_POLICY.maximumPlayersPerSide ||
    b.length >
      BLTI_ABSOLUTE_POLICY.maximumPlayersPerSide ||
    new Set(a).size !== a.length ||
    new Set(b).size !== b.length ||
    a.some(id => !input.rosterA.includes(id)) ||
    b.some(id => !input.rosterB.includes(id))
  ) {
    return unavailable(
      "Invalid roster ownership or trade package."
    );
  }

  for (const id of [...a, ...b]) {
    const player = index.get(id);

    if (
      !player ||
      !validBltiGrade(player.grade) ||
      player.confidence === "unavailable"
    ) {
      return unavailable(
        "A traded player lacks a current valuation."
      );
    }
  }

  const warnings: string[] = [];

  const afterA = [
    ...input.rosterA.filter(
      id => !a.includes(id)
    ),
    ...b,
  ];

  const afterB = [
    ...input.rosterB.filter(
      id => !b.includes(id)
    ),
    ...a,
  ];

  function lineup(ids: readonly string[]) {
    // Never use default lineup settings as verified evidence.
    if (input.lineupSettingsVerified !== true) return null;

    const players = ids.map(
      id => index.get(id)
    );

    if (
      players.some(
        player =>
          !player ||
          player.projectedPointsPerGame === null ||
          player.projectedPointsPerGame < 0 ||
          !Number.isFinite(
            player.projectedPointsPerGame
          )
      )
    ) {
      return null;
    }

    return optimizeBltiFullLineup(
      players.map(player => ({
        id: player!.id,
        position: player!.position,
        projectedPointsPerGame:
          player!.projectedPointsPerGame!,
      })),
      input.lineupSettings
    );
  }

  function checkPositionCoverage(
    before: string[],
    after: string[],
    label: string
  ) {
    for (const position of [
      "QB", "RB", "WR", "TE", "K", "DEF",
    ]) {
      const previous = before.filter(
        id =>
          index.get(id)?.position === position
      ).length;

      const remaining = after.filter(
        id =>
          index.get(id)?.position === position
      ).length;

      if (previous > 0 && remaining === 0) {
        warnings.push(
          `${label} would have no remaining ${position} coverage.`
        );
      } else {
        // Grades are not medical clearances. This measures valued depth only.
        const valued = (ids: string[]) => ids.filter(id => {
          const player = index.get(id);
          return player?.position === position &&
            validBltiGrade(player.grade) && player.grade > 0 &&
            player.confidence !== "unavailable";
        }).length;
        if (valued(before) > 0 && valued(after) === 0) {
          warnings.push(
            `${label} would lose all positively graded ${position} coverage.`
          );
        }
      }
    }
  }

  try {
    const packageA =
      calculateBltiPackageValue(
        a.map(id => index.get(id)!.grade!),
        b.length
      );

    const packageB =
      calculateBltiPackageValue(
        b.map(id => index.get(id)!.grade!),
        a.length
      );

    const rawA = packageA.raw;
    const rawB = packageB.raw;

    const adjustedA = packageA.adjusted;
    const adjustedB = packageB.adjusted;

    const signedGap = roundBltiGrade(
      adjustedA - adjustedB
    );

    const gap = roundBltiGrade(
      Math.abs(signedGap)
    );

    const withinThreshold =
      gap <=
      BLTI_FINAL_TRADE_POLICY.maximumTradeGap;

    const beforeLineupA =
      lineup(input.rosterA);

    const beforeLineupB =
      lineup(input.rosterB);

    const afterLineupA = lineup(afterA);
    const afterLineupB = lineup(afterB);

    const lineupA =
      beforeLineupA && afterLineupA
        ? roundBltiGrade(
            afterLineupA.points -
            beforeLineupA.points
          )
        : null;

    const lineupB =
      beforeLineupB && afterLineupB
        ? roundBltiGrade(
            afterLineupB.points -
            beforeLineupB.points
          )
        : null;

    checkPositionCoverage(
      input.rosterA,
      afterA,
      "Team A"
    );

    checkPositionCoverage(
      input.rosterB,
      afterB,
      "Team B"
    );

    const coverageLossA =
      !!beforeLineupA &&
      !!afterLineupA &&
      afterLineupA.filledSlots <
        beforeLineupA.filledSlots;

    const coverageLossB =
      !!beforeLineupB &&
      !!afterLineupB &&
      afterLineupB.filledSlots <
        beforeLineupB.filledSlots;

    if (coverageLossA) {
      warnings.push(
        "Team A loses starting-lineup coverage."
      );
    }

    if (coverageLossB) {
      warnings.push(
        "Team B loses starting-lineup coverage."
      );
    }

    if (input.lineupSettingsVerified !== true) {
      warnings.push("League lineup settings are unverified; no starting-lineup projections are calculated.");
    } else if (lineupA === null || lineupB === null) {
      warnings.push("Complete lineup projections are unavailable.");
    }

    const rosterRisk = warnings.some(warning =>
      warning.includes("coverage")
    );

    if (Math.abs(signedGap) > 15) {
      warnings.push(
        `${signedGap > 0 ? "Team A" : "Team B"} sends materially more adjusted trade value.`
      );
    }

    const disadvantageA =
      signedGap > 15 &&
      lineupA !== null &&
      lineupA < -3;

    const disadvantageB =
      signedGap < -15 &&
      lineupB !== null &&
      lineupB < -3;

    if (disadvantageA) {
      warnings.push(
        "Team A sacrifices trade value and lineup production."
      );
    }

    if (disadvantageB) {
      warnings.push(
        "Team B sacrifices trade value and lineup production."
      );
    }

    if (a.length !== b.length) {
      warnings.push(
        "Uneven package uses a surplus-player discount. No waiver values are added."
      );
    }

    const provisional =
      input.lineupSettingsVerified !== true ||
      [...a, ...b].some(
        id =>
          index.get(id)!.confidence !==
          "corroborated"
      );

    if ([...a, ...b].some(id =>
      index.get(id)!.confidence !== "corroborated"
    )) {
      warnings.push("One or more player grades are provisional.");
    }

    let goodFaith: string;

    if (!withinThreshold) {
      goodFaith =
        "Outside numerical trade limit";
    } else if (
      disadvantageA ||
      disadvantageB ||
      coverageLossA ||
      coverageLossB ||
      rosterRisk ||
      Math.abs(signedGap) > 15
    ) {
      goodFaith =
        "Within numerical limit, but value or roster disadvantages warrant commissioner review.";
    } else if (
      provisional ||
      lineupA === null ||
      lineupB === null
    ) {
      goodFaith =
        "Within numerical limit; additional evidence or roster context recommended.";
    } else if (
      lineupA >= 0 &&
      lineupB >= 0
    ) {
      goodFaith =
        "Both teams maintain or improve projected starting-lineup production.";
    } else {
      goodFaith =
        "Reasonable negotiation within league rules.";
    }

    return {
      status: "calculated" as const,
      reason: null,

      assessment: {
        rawA,
        rawB,
        adjustedA,
        adjustedB,
        signedGap,
        gap,
        withinThreshold,

        classification:
          classifyBltiTradeGap(gap),

        replacementAdjustmentA:
          -packageA.discount,

        replacementAdjustmentB:
          -packageB.discount,

        packageDiscountA:
          packageA.discount,

        packageDiscountB:
          packageB.discount,

        lineupA,
        lineupB,
        provisional,
        lineupSettingsVerified: input.lineupSettingsVerified === true,
        warnings,
        goodFaith,

        lineupCorrection: 0,

        surplusPlayerDiscount:
          BLTI_FINAL_TRADE_POLICY
            .surplusPlayerDiscount,

        waiverAdditionValuesEnabled: false,
      },

      officialRuling: null,
      officialRulingsEnabled: false,
    };
  } catch {
    return unavailable(
      "Unified trade evaluation failed."
    );
  }
}
