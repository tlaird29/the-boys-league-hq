import {
  NextResponse,
} from "next/server";

import {
  readBltiValuationSnapshot,
} from "../../../../lib/blti-valuation-snapshot-reader";

import {
  loadExperimentalBltiCatalog,
} from "../../../../lib/blti-experimental-valuation-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  const headers = {
    "Cache-Control": "no-store",
  };

  const stored =
    await readBltiValuationSnapshot();

  if (stored.status === "experimental") {
    return NextResponse.json(
      stored,
      { headers }
    );
  }

  const live =
    await loadExperimentalBltiCatalog();

  if (live.status !== "experimental") {
    return NextResponse.json(
      {
        ...live,
        storedSnapshotAvailable: false,
        officialRulingsEnabled: false,
      },
      {
        status: 503,
        headers,
      }
    );
  }

  return NextResponse.json(
    {
      ...live,
      deliverySource: "live-fallback",
      storedSnapshotAvailable: false,
      officialRulingsEnabled: false,
    },
    { headers }
  );
}