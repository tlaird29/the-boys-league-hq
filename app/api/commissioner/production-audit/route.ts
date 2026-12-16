import {
  NextResponse,
} from "next/server";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  getFinalProductionAudit,
} from "../../../../lib/final-production-audit";

import {
  getPreproductionIntegrationAudit,
} from "../../../../lib/preproduction-integration-audit";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

const HEADERS = {
  "Cache-Control":
    "private, no-store, max-age=0",

  "X-Content-Type-Options":
    "nosniff",

  "X-Robots-Tag":
    "noindex, nofollow",
};

export async function GET() {
  try {
    const user =
      await commissioner();

    if (!user) {
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
          headers: HEADERS,
        }
      );
    }

    const now =
      new Date();

    const audit =
      getFinalProductionAudit(now);

    const preproductionIntegration =
      getPreproductionIntegrationAudit(now);

    return NextResponse.json(
      {
        system:
          "the-boys-league-hq",

        report:
          "final-production-audit",

        ...audit,

        preproductionIntegration,
      },
      {
        status: 200,
        headers: HEADERS,
      }
    );
  } catch {
    console.error(
      "Production audit request failed."
    );

    return NextResponse.json(
      {
        error:
          "Production audit unavailable.",
      },
      {
        status: 500,
        headers: HEADERS,
      }
    );
  }
}