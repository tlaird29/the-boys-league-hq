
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

export function evaluateBltiUnifiedTrade(
  input: BltiUnifiedTradeInput
) {

  const unavailable = (
    reason: string
  ) => ({

    status: "unavailable" as const,

    assessment: null,

    reason,

    officialRuling: null,

    officialRulingsEnabled: false,
  });

  const now =
    input.now ?? Date.now();

  const age =

    (now - Date.parse(input.calculatedAt))

      / 3600000;

  if (

    !input.snapshotId.trim() ||

    !Number.isInteger(input.season) ||

    input.season < 2020 ||

    input.season > 2100 ||

    !Number.isFinite(age) ||

    age < 0 ||

    age > 48 ||

    !input.rosterOwnershipVerified ||

    !input.lineupSettingsVerified

  ) {

    return unavailable(
      "Current valuation or league roster evidence is unverified."
    );
  }

  const index = new Map<
    string,
    BltiUnifiedPlayer
  >();

  for (const player of input.players) {

    if (

      !player.id.trim() ||

      index.has(player.id) ||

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

    index.set(
      player.id,
      player
    );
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

    a.some(
      id => !input.rosterA.includes(id)
    ) ||

    b.some(
      id => !input.rosterB.includes(id)
    )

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

  const sum = (
    ids: readonly string[]
  ) =>

    roundBltiGrade(

      ids.reduce(

        (total, id) =>
          total + index.get(id)!.grade!,

        0
      )
    );

  const rawA = sum(a);

  const rawB = sum(b);

  const slotsA =
    Math.max(0, a.length - b.length);

  const slotsB =
    Math.max(0, b.length - a.length);

  const unequal =
    slotsA > 0 || slotsB > 0;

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

  function lineup(
    ids: readonly string[]
  ) {

    const players = ids.map(
      id => index.get(id)
    );

    if (

      players.some(

        player =>

          !player ||

          player.projectedPointsPerGame === null ||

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

  try {

    let adjustmentA = 0;

    let adjustmentB = 0;

    if (unequal) {

      if (

        !input.waiverPoolVerified ||

        new Set(input.waiverPlayerIds).size !==
          input.waiverPlayerIds.length ||

        input.waiverPlayerIds.some(
          id => allRostered.has(id)
        )

      ) {

        return unavailable(
          "Verified unrostered waiver players are required."
        );
      }

      const waivers =
        input.waiverPlayerIds

          .map(id => index.get(id))

          .filter(

            (player): player is BltiUnifiedPlayer =>

              !!player &&

              validBltiGrade(player.grade) &&

              player.confidence !== "unavailable"
          )

          .sort(

            (a, b) =>

              b.grade! - a.grade! ||

              a.id.localeCompare(b.id)
          );

      if (

        waivers.length <
          Math.max(slotsA, slotsB)

      ) {

        return unavailable(
          "Insufficient verified waiver replacement coverage."
        );
      }

      function replacementValue(
        slots: number
      ) {

        return waivers

          .slice(0, slots)

          .reduce(

            (total, player) =>
              total + player.grade!,

            0
          );
      }

      adjustmentA =
        replacementValue(slotsB);

      adjustmentB =
        replacementValue(slotsA);

      warnings.push(
        "Uneven package includes modeled waiver replacement value."
      );
    }

    const adjustedA =
      roundBltiGrade(
        rawA + adjustmentA
      );

    const adjustedB =
      roundBltiGrade(
        rawB + adjustmentB
      );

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

        BLTI_ABSOLUTE_POLICY.maximumTradeGap;

    const beforeLineupA =
      lineup(input.rosterA);

    const beforeLineupB =
      lineup(input.rosterB);

    const afterLineupA =
      lineup(afterA);

    const afterLineupB =
      lineup(afterB);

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

    if (

      beforeLineupA &&

      afterLineupA &&

      afterLineupA.filledSlots <
        beforeLineupA.filledSlots

    ) {

      warnings.push(
        "Team A loses starting-lineup coverage."
      );
    }

    if (

      beforeLineupB &&

      afterLineupB &&

      afterLineupB.filledSlots <
        beforeLineupB.filledSlots

    ) {

      warnings.push(
        "Team B loses starting-lineup coverage."
      );
    }

    if (

      lineupA === null ||

      lineupB === null

    ) {

      warnings.push(
        "Complete lineup projections are unavailable."
      );
    }

    if (

      signedGap > 15 &&

      lineupA !== null &&

      lineupA < -3

    ) {

      warnings.push(
        "Team A sacrifices trade value and lineup production."
      );
    }

    if (

      signedGap < -15 &&

      lineupB !== null &&

      lineupB < -3

    ) {

      warnings.push(
        "Team B sacrifices trade value and lineup production."
      );
    }

    const provisional =

      [...a, ...b].some(

        id =>

          index.get(id)!.confidence !==
            "corroborated"
      );

    if (provisional) {

      warnings.push(
        "One or more player grades are provisional."
      );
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
          roundBltiGrade(adjustmentA),

        replacementAdjustmentB:
          roundBltiGrade(adjustmentB),

        lineupA,

        lineupB,

        provisional,

        warnings,

        goodFaith:

          !withinThreshold

            ? "Outside numerical trade limit"

            : warnings.length > 0

              ? "Additional roster context recommended"

              : "Reasonable negotiation within league rules",

        lineupCorrection: 0,

        surplusPlayerDiscount: 0,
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
