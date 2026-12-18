import { timingSafeEqual } from "node:crypto";

import {
  refreshBltiPlayerCatalog,
} from "../../../../lib/blti-player-catalog-refresh";

import {
  runIndependentBltiCron,
  unauthorizedIndependentCron,
} from "../../../../lib/blti-independent-cron";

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

  const supplied = Buffer.from(
    request.headers.get("authorization") ?? "",
    "utf8"
  );

  const expected = Buffer.from(
    `Bearer ${secret}`,
    "utf8"
  );

  return (
    supplied.length === expected.length &&
    timingSafeEqual(supplied, expected)
  );
}

export async function GET(
  request: Request
) {
  if (!authorized(request)) {
    return unauthorizedIndependentCron();
  }

  return runIndependentBltiCron(
    "player-catalog",
    async () => {
      return refreshBltiPlayerCatalog();
    }
  );
}