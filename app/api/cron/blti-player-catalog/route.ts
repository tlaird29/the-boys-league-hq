import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import {
  refreshBltiPlayerCatalog,
} from "../../../../lib/blti-player-catalog-refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  const supplied = Buffer.from(
    request.headers.get("authorization") ?? ""
  );

  const expected = Buffer.from(`Bearer ${secret ?? ""}`);

  if (
    !secret ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const result = await refreshBltiPlayerCatalog();

  const success = [
    "completed",
    "not-due",
    "superseded",
  ].includes(result.status);

  console.info(
    "[BLTI_PLAYER_CATALOG]",
    JSON.stringify(result)
  );

  return NextResponse.json(
    {
      success,
      ...result,
    },
    {
      status: success ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}