
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  loadBltiHubSnapshot,
} from "../../../../lib/blti-unified-hub-loader";

import {
  validateBltiUnifiedSnapshot,
} from "../../../../lib/blti-unified-snapshot";

import {
  evaluateBltiHubTrade,
  validBltiHubTradeRequest,
} from "../../../../lib/blti-unified-hub-service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

function response(
  body: unknown,
  status = 200
) {
  return NextResponse.json(
    body,
    {
      status,

      headers: {
        "Cache-Control":
          "private, no-store",
      },
    }
  );
}

export async function GET() {
  const loaded =
    await loadBltiHubSnapshot();

  if (loaded.status !== "ready") {
    return response({
      status: "unavailable",

      reason: loaded.reason,

      players: [],

      teams: [],

      officialRulingsEnabled: false,
    });
  }

  const validation =
    validateBltiUnifiedSnapshot(
      loaded.snapshot,
      loaded.expectedSeason
    );

  if (!validation.valid) {
    return response({
      status: "unavailable",

      reason:
        "Current valuation evidence is incomplete.",

      players: [],

      teams: [],

      officialRulingsEnabled: false,
    });
  }

  const snapshot =
    loaded.snapshot;

  return response({
    status: "ready",

    snapshotId:
      snapshot.snapshotId,

    season: snapshot.season,

    throughWeek:
      snapshot.throughWeek,

    calculatedAt:
      snapshot.calculatedAt,

    players: snapshot.players,

    teams: snapshot.teams,

    historicalCalibrationVerified:
      snapshot.historicalCalibrationVerified,

    officialRulingsEnabled: false,
  });
}

export async function POST(
  request: NextRequest
) {
  const contentType =
    request.headers.get(
      "content-type"
    ) ?? "";

  if (
    !contentType
      .toLowerCase()
      .startsWith("application/json")
  ) {
    return response(
      {
        error: "JSON request required.",
      },
      415
    );
  }

  let body: unknown;

  try {
    const raw =
      await request.text();

    if (raw.length > 12000) {
      return response(
        {
          error: "Request too large.",
        },
        413
      );
    }

    body = JSON.parse(raw);

  } catch {
    return response(
      {
        error: "Invalid JSON request.",
      },
      400
    );
  }

  if (!validBltiHubTradeRequest(body)) {
    return response(
      {
        error: "Invalid trade selection.",
      },
      400
    );
  }

  const loaded =
    await loadBltiHubSnapshot();

  if (loaded.status !== "ready") {
    return response(
      {
        status: "unavailable",

        reason: loaded.reason,

        assessment: null,

        suggestions: [],

        officialRulingsEnabled: false,
      },
      503
    );
  }

  if (
    body.snapshotId !==
      loaded.snapshot.snapshotId
  ) {
    return response(
      {
        status: "unavailable",

        reason:
          "Valuations have changed. Reload the Trade Hub.",
      },
      409
    );
  }

  return response(
    evaluateBltiHubTrade(
      loaded.snapshot,
      body,
      loaded.expectedSeason
    )
  );
}
