
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

import {
  evaluateDynamicTradeImpact,
  type VerifiedTradeImpactSignal,
} from "./newsletter-dynamic-trade-impact";

export type NewsletterTradeImpact = {
  id: string;
  season: number;
  completedWeek: number;
  evaluatedThroughWeek: number;
  managerA: string;
  managerB: string;
  playersReceivedByA: readonly string[];
  playersReceivedByB: readonly string[];
  pointsReceivedByA: number;
  pointsReceivedByB: number;
  completed: boolean;
  verified: boolean;
  scoringCoverageVerified: boolean;
  revision: number;
  impactSignals?:
    readonly VerifiedTradeImpactSignal[];
};

export const NEWSLETTER_TRADE_POLICY =
  Object.freeze({
    fixedPointDifferenceRequired: false,
    mandatoryWaitingPeriod: false,
    minimumEditorialSignificance: 20,
    automaticTradeWinner: false,
    allowImmediateImpact: true,
  });

function validPlayers(
  players: readonly string[]
): boolean {

  return (
    Array.isArray(players) &&
    players.length > 0 &&
    players.every(player =>
      typeof player === "string" &&
      player.trim().length > 0 &&
      player.length <= 100
    ) &&
    new Set(players).size === players.length
  );
}

export function buildTradeStorylines(
  trades: readonly NewsletterTradeImpact[],
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  const counts = new Map<string, number>();

  for (const trade of trades) {

    counts.set(
      trade.id,
      (counts.get(trade.id) ?? 0) + 1
    );
  }

  const storylines: HistoricalStoryline[] = [];

  for (const trade of trades) {

    if (
      !trade.id.trim() ||
      counts.get(trade.id) !== 1 ||
      trade.season !== context.season ||
      trade.completed !== true ||
      trade.verified !== true ||
      trade.scoringCoverageVerified !== true ||
      !Number.isSafeInteger(trade.revision) ||
      trade.revision < 1 ||
      !Number.isInteger(trade.completedWeek) ||
      trade.completedWeek < 1 ||
      !Number.isInteger(
        trade.evaluatedThroughWeek
      ) ||
      trade.evaluatedThroughWeek !== context.week ||
      trade.evaluatedThroughWeek > 18 ||
      trade.completedWeek >
        trade.evaluatedThroughWeek ||
      trade.managerA === trade.managerB ||
      !isActiveManager(trade.managerA) ||
      !isActiveManager(trade.managerB) ||
      !validPlayers(trade.playersReceivedByA) ||
      !validPlayers(trade.playersReceivedByB) ||
      !Number.isFinite(trade.pointsReceivedByA) ||
      !Number.isFinite(trade.pointsReceivedByB)
    ) {
      continue;
    }

    const relevantManagers = [
      trade.managerA,
      trade.managerB,
    ].filter(managerId =>
      context.managerIds.includes(managerId)
    );

    if (!relevantManagers.length) {
      continue;
    }

    const impact =
      evaluateDynamicTradeImpact({
        managerA: trade.managerA,
        managerB: trade.managerB,
        season: trade.season,
        completedWeek: trade.completedWeek,
        evaluatedThroughWeek:
          trade.evaluatedThroughWeek,
        pointsReceivedByA:
          trade.pointsReceivedByA,
        pointsReceivedByB:
          trade.pointsReceivedByB,
        playersReceivedByA:
          trade.playersReceivedByA.length,
        playersReceivedByB:
          trade.playersReceivedByB.length,
        signals: trade.impactSignals,
      });

    if (
      impact.significance <
        NEWSLETTER_TRADE_POLICY
          .minimumEditorialSignificance
    ) {
      continue;
    }

    const pointsA =
      Number(
        trade.pointsReceivedByA.toFixed(2)
      );

    const pointsB =
      Number(
        trade.pointsReceivedByB.toFixed(2)
      );

    const key =
      `trade-impact:${trade.season}:${trade.id}`;

    const scoringFact =
      `Following their Week ${trade.completedWeek} ` +
      `trade, players received by ${trade.managerA} ` +
      `scored ${pointsA} fantasy points and players ` +
      `received by ${trade.managerB} scored ` +
      `${pointsB} through Week ${context.week}.`;

    const strongestSignal =
      impact.verifiedSignals[0];

    const fact = strongestSignal
      ? `${scoringFact} ${strongestSignal.description}`
      : `${scoringFact} These are player scoring ` +
        `totals, not proof of lineup contribution ` +
        `or overall trade value.`;

    if (fact.length > 500) {
      continue;
    }

    storylines.push({
      id: `${key}:${context.week}`,
      category: "trade-impact",
      managerIds: [
        trade.managerA,
        trade.managerB,
      ],
      season: context.season,
      week: context.week,
      fact,
      evidence: {
        source: "verified-trade-impact",
        recordId: trade.id,
        revision: trade.revision,
        verified: true,
      },
      importance:
        Math.min(
          100,
          35 + impact.significance * 0.65
        ),
      storylineKey: key,
    });
  }

  return storylines;
}
