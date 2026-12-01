import {
  NextResponse,
} from "next/server";

import {
  getDocumentaryCoordinatorStatus,
} from "../../../../lib/documentary-coordinator";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET() {
  const status =
    getDocumentaryCoordinatorStatus();

  return NextResponse.json(
    {
      system: "documentary-production",
      ...status,
    },
    {
      status: 200,

      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}