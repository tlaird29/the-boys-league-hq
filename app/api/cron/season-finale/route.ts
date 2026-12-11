import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  getScheduledPostseasonStatus,
} from "../../../../lib/postseason-processing";

import {
  getDocumentaryCoordinatorStatus,
} from "../../../../lib/documentary-coordinator";

import {
  getAnnualFinaleIntegrationStatus,
} from "../../../../lib/annual-season-finale-service";

import {
  getAnnualAwardDatabaseAccess,
} from "../../../../lib/annual-award-database-service";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 60;

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function authorized(
  authorization: string | null,
  secret: string | undefined
): boolean {
  if (!secret || !authorization) {
    return false;
  }

  const expected = Buffer.from(
    `Bearer ${secret}`,
    "utf8"
  );

  const supplied = Buffer.from(
    authorization,
    "utf8"
  );

  if (
    expected.length !== supplied.length
  ) {
    return false;
  }

  return timingSafeEqual(
    expected,
    supplied
  );
}

export async function GET(
  request: NextRequest
) {
  const secret =
    process.env.CRON_SECRET;

  if (
    !authorized(
      request.headers.get("authorization"),
      secret
    )
  ) {
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
        headers: RESPONSE_HEADERS,
      }
    );
  }

  try {
    const status =
      getScheduledPostseasonStatus();

    const documentaries =
      getDocumentaryCoordinatorStatus();

    const annualFinale =
      getAnnualFinaleIntegrationStatus();

    const awardAccess =
      getAnnualAwardDatabaseAccess();

    return NextResponse.json(
      {
        job: "season-finale",

        executionMode:
          "readiness-check-only",

        ...status,

        annualAwards: {
          databaseReaderImplemented: true,

          authorizedReadsEnabled:
            awardAccess.readAllowed,

          authorizedWritesEnabled:
            awardAccess.writeAllowed,

          commissionerApprovalRequired: true,

          automaticPublicationEnabled: false,

          databaseWrites: 0,
          emailsSent: 0,
        },

        annualFinale,

        documentaries: {
          status: documentaries.status,

          currentSeason:
            documentaries.currentSeason,

          infrastructure:
            documentaries.infrastructure,

          activationRequirements:
            documentaries.activationRequirements,

          queue:
            documentaries.queue,

          productionActivationEnabled: false,
          readyForExecution: false,
          readyForPublication: false,
          narrationRequests: 0,
          renderingRequests: 0,
          databaseWrites: 0,
          storageWrites: 0,
          emailsSent: 0,
          amountSpentCents: 0,
        },
      },
      {
        status: 200,
        headers: RESPONSE_HEADERS,
      }
    );
  } catch {
    console.error(
      "Postseason readiness check failed."
    );

    return NextResponse.json(
      {
        error:
          "Postseason readiness check failed.",
      },
      {
        status: 500,
        headers: RESPONSE_HEADERS,
      }
    );
  }
}
