
import {
  timingSafeEqual,
} from "node:crypto";

import {
  NextResponse,
} from "next/server";

import {
  runBltiUnifiedRefresh,
  getBltiExecutionReadiness,
} from "../../../../lib/blti-unified-refresh-service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 120;

function authorized(
  request: Request
): boolean {
  const secret =
    process.env.CRON_SECRET;

  if (!secret) {
    return false;
  }

  const supplied =
    request.headers.get(
      "authorization"
    );

  if (!supplied) {
    return false;
  }

  const expected =
    `Bearer ${secret}`;

  const suppliedBuffer =
    Buffer.from(supplied);

  const expectedBuffer =
    Buffer.from(expected);

  if (
    suppliedBuffer.length !==
    expectedBuffer.length
  ) {
    return false;
  }

  return timingSafeEqual(
    suppliedBuffer,
    expectedBuffer
  );
}

export async function GET(
  request: Request
) {
  const headers = {
    "Cache-Control":
      "no-store, max-age=0",
  };

  if (!authorized(request)) {
    return NextResponse.json(
      {
        success: false,
        error: "Unauthorized",
      },
      {
        status: 401,
        headers,
      }
    );
  }

  const startedAt =
    new Date().toISOString();

  const readiness =
    getBltiExecutionReadiness();

  const result =
    await runBltiUnifiedRefresh();

  const failed =
    result.status === "failed" ||
    result.status === "storage-failed";

  const response = {
    success: !failed,

    mode: "unified-blti",

    startedAt,

    completedAt:
      new Date().toISOString(),

    ...result,

    readiness,

    issues:
      result.status === "blocked"
        ? readiness.blockers
        : failed
          ? [result.reason]
          : [],

    officialRulingsEnabled: false,
  };

  console.info(
    "[BLTI_REFRESH]",
    JSON.stringify(response)
  );

  return NextResponse.json(
    response,
    {
      status:
        failed ? 503 : 200,
      headers,
    }
  );
}
