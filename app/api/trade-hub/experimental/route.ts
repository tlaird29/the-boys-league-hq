import {
  NextResponse,
} from "next/server";

import {
  readBltiValuationSnapshot,
} from "../../../../lib/blti-valuation-snapshot-reader";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = {
    "Cache-Control": "no-store",
  };

  const stored =
    await readBltiValuationSnapshot();

  if (stored.status !== "experimental") {
    return NextResponse.json(
      {
        status: "unavailable",
        reason:
          "Stored BLTI grades are unavailable or require refreshing.",
        players: [],
        officialRulingsEnabled: false,
      },
      {
        status: 503,
        headers,
      }
    );
  }

  const data =
    stored as Record<string, unknown>;

  if (!Array.isArray(data.players)) {
    return NextResponse.json(
      {
        status: "unavailable",
        reason: "Invalid valuation catalog.",
        players: [],
        officialRulingsEnabled: false,
      },
      {
        status: 503,
        headers,
      }
    );
  }

  const players = data.players.map(
    (player: Record<string, unknown>) => ({
      id: player.id,

      name: player.name,

      position: player.position,

      team: player.team,

      grade: player.grade,

      performanceGrade:
        player.performanceGrade ?? null,

      positionalRank:
        player.positionalRank,

      overallRank:
        player.overallRank,

      estimatedPointsPerGame:
        player.estimatedPointsPerGame,

      externalSourceCount:
        player.externalSourceCount,

      availability:
        player.availability,

      injuryStatus:
        player.injuryStatus,

      injuryMultiplier:
        player.injuryMultiplier ?? null,

      injuryTimelineVerified:
        player.injuryTimelineVerified === true,

      expectedWeeksMissed:
        player.expectedWeeksMissed ?? null,

      valuationReason:
        player.valuationReason ?? null,

      evidenceConfidence:
        player.evidenceConfidence ??
        "unclassified",

      officialRulingsEnabled: false,
    })
  );

  const valuedPlayerCount =
    players.filter(
      player =>
        typeof player.grade === "number" &&
        Number.isFinite(player.grade)
    ).length;

  const positiveValuePlayerCount =
    players.filter(
      player =>
        typeof player.grade === "number" &&
        player.grade > 0
    ).length;

  const zeroValuePlayerCount =
    players.filter(
      player => player.grade === 0
    ).length;

  const unresolvedPlayerCount =
    players.length - valuedPlayerCount;

  const injuryAdjustedPlayerCount =
    players.filter(
      player =>
        typeof player.grade === "number" &&
        typeof player.injuryMultiplier ===
          "number" &&
        player.injuryMultiplier < 1
    ).length;

  const coveragePercent =
    players.length > 0
      ? Math.round(
          (
            valuedPlayerCount /
            players.length
          ) * 1000
        ) / 10
      : 0;

  return NextResponse.json(
    {
      status: "experimental",

      season: data.season,

      throughWeek: data.throughWeek,

      calculatedAt: data.calculatedAt,

      playerCount: players.length,

      valuedPlayerCount,

      positiveValuePlayerCount,

      zeroValuePlayerCount,

      unresolvedPlayerCount,

      injuryAdjustedPlayerCount,

      coveragePercent,

      injuryTimelineCount:
        data.injuryTimelineCount ?? 0,

      injuryAdjustmentEngineEnabled:
        data.injuryAdjustmentEngineEnabled ===
        true,

      automaticInjuryTimelineSourceVerified:
        data.automaticInjuryTimelineSourceVerified ===
        true,

      fantasyChampionshipWeek:
        data.fantasyChampionshipWeek ?? null,

      fantasyChampionshipWeekVerified:
        data.fantasyChampionshipWeekVerified ===
        true,

      remainingFantasyWeeks:
        data.remainingFantasyWeeks ?? null,

      deliverySource: "stored-snapshot",

      players,

      historicalCalibrationVerified: false,

      projectionsVerified: false,

      officialRulingsEnabled: false,
    },
    { headers }
  );
}