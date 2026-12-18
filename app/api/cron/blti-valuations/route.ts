import { timingSafeEqual } from "node:crypto";

import {
  refreshBltiValuationSnapshot,
} from "../../../../lib/blti-valuation-snapshot-refresh";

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
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return false;
  }

  const expected = Buffer.from(
    `Bearer ${secret}`,
    "utf8"
  );

  const supplied = Buffer.from(
    request.headers.get("authorization") ?? "",
    "utf8"
  );

  return (
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied)
  );
}

export async function GET(
  request: Request
) {
  if (!authorized(request)) {
    return unauthorizedIndependentCron();
  }

  return runIndependentBltiCron(
    "valuations",

    async () => {
      return refreshBltiValuationSnapshot();
    }
  );
}