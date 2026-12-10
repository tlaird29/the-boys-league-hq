import { NextResponse } from "next/server";

import {
  loadExperimentalBltiCatalog,
} from "../../../../lib/blti-experimental-valuation-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  const catalog =
    await loadExperimentalBltiCatalog();

  if (catalog.status !== "experimental") {
    return NextResponse.json(
      catalog,
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return NextResponse.json(
    catalog,
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}