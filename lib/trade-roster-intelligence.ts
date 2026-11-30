
import {
  createTradeEngine,
  roundTradeValue,
  type Player,
  type Position,
  type Trade,
} from "./trade-engine";

export const ROSTER_INTELLIGENCE_POLICY = {
  version: "1.0-demo",
  substantialLineupLoss: 5,
  substantialValueLoss: 15,
  minimumDepth: {
    QB: 2,
    RB: 3,
    WR: 3,
    TE: 2,
  },
  officialRulingsEnabled: false,
} as const;

export type TeamContext = {
  wins: number;
  losses: number;
  ties: number;
  playoffEliminated: boolean;
};

const POSITIONS: Position[] = [
  "QB",
  "RB",
  "WR",
  "TE",
];

function validateContext(
  context?: TeamContext
) {
  if (!context) return;

  const numbers = [
    context.wins,
    context.losses,
    context.ties,
  ];

  if (
    numbers.some(
      n =>
        !Number.isInteger(n) ||
        n < 0
    ) ||
    typeof context.playoffEliminated
      !== "boolean"
  ) {
    throw new Error(
      "Invalid team context."
    );
  }
}

function winPercentage(
  context?: TeamContext
) {
  if (!context) return null;

  const games =
    context.wins +
    context.losses +
    context.ties;

  return games > 0
    ? (
        context.wins +
        context.ties * 0.5
      ) / games
    : null;
}

export function analyzeTradeIntelligence(
  players: readonly Player[],
  rosterA: readonly string[],
  rosterB: readonly string[],
  trade: Trade,
  contextA?: TeamContext,
  contextB?: TeamContext
) {
  validateContext(contextA);
  validateContext(contextB);

  const engine =
    createTradeEngine(players);

  const index =
    new Map(
      players.map(
        player => [player.id, player]
      )
    );

  const assessment =
    engine.evaluate(
      rosterA,
      rosterB,
      trade
    );

  const { afterA, afterB } =
    engine.applyTrade(
      rosterA,
      rosterB,
      trade
    );

  function analyzeTeam(
    before: readonly string[],
    after: readonly string[],
    outgoing: number,
    incoming: number,
    context?: TeamContext
  ) {
    const beforeLineup =
      engine.lineup(before);

    const afterLineup =
      engine.lineup(after);

    const lineupChange =
      roundTradeValue(
        afterLineup.points -
        beforeLineup.points
      );

    const valueChange =
      roundTradeValue(
        incoming - outgoing
      );

    const positionalDepth =
      POSITIONS.map(position => {
        const oldPlayers =
          before.filter(
            id =>
              index.get(id)?.pos ===
              position
          );

        const newPlayers =
          after.filter(
            id =>
              index.get(id)?.pos ===
              position
          );

        const target =
          ROSTER_INTELLIGENCE_POLICY
            .minimumDepth[position];

        return {
          position,

          before:
            oldPlayers.length,

          after:
            newPlayers.length,

          change:
            newPlayers.length -
            oldPlayers.length,

          target,

          beforeDeficit:
            Math.max(
              0,
              target - oldPlayers.length
            ),

          afterDeficit:
            Math.max(
              0,
              target - newPlayers.length
            ),
        };
      });

    const improvedPositions =
      positionalDepth
        .filter(
          position =>
            position.afterDeficit <
            position.beforeDeficit
        )
        .map(
          position =>
            position.position
        );

    const weakenedPositions =
      positionalDepth
        .filter(
          position =>
            position.afterDeficit >
            position.beforeDeficit
        )
        .map(
          position =>
            position.position
        );

    const benefits: string[] = [];
    const concerns: string[] = [];

    if (lineupChange > 0) {
      benefits.push(
        `Modeled weekly lineup improves ` +
        `by ${lineupChange.toFixed(2)} points.`
      );
    }

    if (lineupChange < 0) {
      concerns.push(
        `Modeled weekly lineup declines ` +
        `by ${Math.abs(lineupChange).toFixed(2)} points.`
      );
    }

    if (valueChange > 0) {
      benefits.push(
        `Receives ${valueChange.toFixed(2)} ` +
        `additional adjusted trade value.`
      );
    }

    if (valueChange < 0) {
      concerns.push(
        `Gives up ${Math.abs(valueChange).toFixed(2)} ` +
        `more adjusted trade value than received.`
      );
    }

    if (improvedPositions.length) {
      benefits.push(
        `Improves depth at ` +
        improvedPositions.join(", ") +
        "."
      );
    }

    if (weakenedPositions.length) {
      concerns.push(
        `Weakens depth at ` +
        weakenedPositions.join(", ") +
        "."
      );
    }

    const coverageLost =
      afterLineup.filledSlots <
      beforeLineup.filledSlots;

    if (coverageLost) {
      concerns.push(
        "Trade reduces starting-lineup coverage."
      );
    }

    if (
      afterLineup.filledSlots >
      beforeLineup.filledSlots
    ) {
      benefits.push(
        "Trade improves starting-lineup coverage."
      );
    }

    const rosterSizeChange =
      after.length - before.length;

    if (rosterSizeChange > 0) {
      concerns.push(
        "Additional players may require " +
        "roster cuts."
      );
    }

    if (rosterSizeChange < 0) {
      benefits.push(
        "Opens roster space for possible " +
        "waiver additions."
      );
    }

    const percentage =
      winPercentage(context);

    const struggling =
      percentage !== null &&
      percentage < 0.4;

    const substantialLoss =
      lineupChange <=
        -ROSTER_INTELLIGENCE_POLICY
          .substantialLineupLoss &&
      valueChange <=
        -ROSTER_INTELLIGENCE_POLICY
          .substantialValueLoss;

    const vulnerable =
      struggling ||
      context?.playoffEliminated === true;

    const heightenedReview =
      vulnerable && substantialLoss;

    if (heightenedReview) {
      concerns.push(
        "A struggling or eliminated team " +
        "loses substantial modeled production " +
        "and adjusted trade value. " +
        "Commissioner review recommended."
      );
    }

    return {
      lineupBefore:
        beforeLineup.points,

      lineupAfter:
        afterLineup.points,

      lineupChange,

      valueChange,

      rosterSizeChange,

      positionalDepth,

      improvedPositions,

      weakenedPositions,

      coverageLost,

      substantialLoss,

      heightenedReview,

      teamContextAvailable:
        Boolean(context),

      winPercentage:
        percentage,

      playoffEliminated:
        context?.playoffEliminated ?? null,

      benefits,

      concerns,
    };
  }

  const teamA =
    analyzeTeam(
      rosterA,
      afterA,
      assessment.adjustedA,
      assessment.adjustedB,
      contextA
    );

  const teamB =
    analyzeTeam(
      rosterB,
      afterB,
      assessment.adjustedB,
      assessment.adjustedA,
      contextB
    );

  const warnings = [
    ...assessment.riskFlags,
  ];

  if (teamA.heightenedReview) {
    warnings.push(
      "Team A requires heightened " +
      "commissioner review."
    );
  }

  if (teamB.heightenedReview) {
    warnings.push(
      "Team B requires heightened " +
      "commissioner review."
    );
  }

  const mutualLineupBenefit =
    teamA.lineupChange > 0 &&
    teamB.lineupChange > 0;

  const mutualRosterBenefit =
    teamA.benefits.length > 0 &&
    teamB.benefits.length > 0;

  const heightenedReview =
    teamA.heightenedReview ||
    teamB.heightenedReview ||
    teamA.coverageLost ||
    teamB.coverageLost ||
    teamA.substantialLoss ||
    teamB.substantialLoss;

  const recommendation =
    !assessment.allowed
      ? "REBALANCE"
      : heightenedReview
        ? "COMMISSIONER REVIEW"
        : mutualLineupBenefit
          ? "STRONG MUTUAL FIT"
          : mutualRosterBenefit
            ? "POTENTIAL MUTUAL BENEFIT"
            : "REVIEW TEAM NEEDS";

  return {
    assessment,

    teamA,

    teamB,

    warnings:
      [...new Set(warnings)],

    recommendation,

    mutualLineupBenefit,

    mutualRosterBenefit,

    heightenedReview,

    numericalDecision:
      assessment.allowed
        ? "ALLOW"
        : "VETO",

    thresholdUnchanged: true,

    riskOverridesNumericalRule: false,

    commissionerReviewRequired: true,

    fictional: true,

    officialRulingsEnabled: false,

    limitations: [
      "Player valuations are illustrative.",
      "Depth targets are modeling assumptions.",
      "Injuries and bye weeks are not modeled.",
      "Waiver replacements are not modeled.",
      "Actual roster limits remain unverified.",
      "Team context must be independently verified.",
      "Risk indicators do not establish intent or collusion.",
    ],
  };
}
