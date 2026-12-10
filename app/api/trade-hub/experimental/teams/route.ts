import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  validExperimentalTeamRequest,
  evaluateExperimentalTeamRequest,
} from "../../../../../lib/blti-experimental-team-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function respond(
  body: unknown,
  status = 200
) {
  return NextResponse.json(
    body,
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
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
    return respond(
      {
        error: "JSON request required.",
      },
      415
    );
  }

  let body: unknown;

  try {
    const raw = await request.text();

    if (raw.length > 16000) {
      return respond(
        {
          error: "Request too large.",
        },
        413
      );
    }

    body = JSON.parse(raw);
  } catch {
    return respond(
      {
        error: "Invalid JSON request.",
      },
      400
    );
  }

  if (!validExperimentalTeamRequest(body)) {
    return respond(
      {
        error: "Invalid team or trade selection.",
      },
      400
    );
  }

  try {
    const result =
      await evaluateExperimentalTeamRequest(
        body
      );

    return respond(
      result,
      result.status === "calculated"
        ? 200
        : 422
    );
  } catch {
    return respond(
      {
        status: "unavailable",
        reason: "Team evaluation failed.",
        officialRulingsEnabled: false,
      },
      503
    );
  }
}