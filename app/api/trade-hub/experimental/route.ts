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
      positionalRank: player.positionalRank,
      overallRank: player.overallRank,
      estimatedPointsPerGame:
        player.estimatedPointsPerGame,
      externalSourceCount:
        player.externalSourceCount,
      availability: player.availability,
      injuryStatus: player.injuryStatus,
      officialRulingsEnabled: false,
    })
  );

  return NextResponse.json(
    {
      status: "experimental",
      season: data.season,
      throughWeek: data.throughWeek,
      calculatedAt: data.calculatedAt,
      playerCount: data.playerCount,
      valuedPlayerCount:
        data.valuedPlayerCount,
      deliverySource: "stored-snapshot",
      players,
      historicalCalibrationVerified: false,
      projectionsVerified: false,
      officialRulingsEnabled: false,
    },
    { headers }
  );
}