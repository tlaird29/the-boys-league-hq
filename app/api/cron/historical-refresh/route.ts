
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  getHistoricalAccessPolicy,
} from "../../../../lib/historical-access-policy";

import {
  HISTORICAL_REFRESH_SCHEDULE,
  getHistoricalLocalDate,
  getDailyHistoricalRefreshKey,
  isHistoricalRefreshDue,
} from "../../../../lib/historical-refresh-schedule";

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

  const expected =
    Buffer.from(
      `Bearer ${secret}`,
      "utf8"
    );

  const supplied =
    Buffer.from(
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

  if (
    !authorized(
      request.headers.get("authorization"),
      process.env.CRON_SECRET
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

    const now =
      new Date();

    const policy =
      getHistoricalAccessPolicy();

    const local =
      getHistoricalLocalDate(now);

    const due =
      isHistoricalRefreshDue(now);

    const publicationAuthorized =
      policy.historicalRecordPublicationAllowed;

    const productionEnabled =
      HISTORICAL_REFRESH_SCHEDULE
        .productionEnabled;

    return NextResponse.json(

      {

        job: "historical-refresh",

        executionMode:
          "readiness-check-only",

        status:
          !publicationAuthorized
            ? "blocked"
            : !productionEnabled
              ? "disabled"
              : !due
                ? "not-due"
                : "awaiting-runtime-integration",

        schedule: {

          timezone:
            HISTORICAL_REFRESH_SCHEDULE
              .timezone,

          targetHour:
            HISTORICAL_REFRESH_SCHEDULE
              .dailyRefreshHour,

          targetMinute:
            HISTORICAL_REFRESH_SCHEDULE
              .dailyRefreshMinute,

          localDate: local.date,

          localHour: local.hour,

          localMinute: local.minute,

          executionKey:
            getDailyHistoricalRefreshKey(now),

          due,

          maximumAttempts:
            HISTORICAL_REFRESH_SCHEDULE
              .maximumAttempts,
        },

        authorization: {

          historicalPublicationAuthorized:
            publicationAuthorized,

          productionEnabled,

          runtimeConnected: false,

          readyForExecution: false,
        },

        commissioner: {

          refreshApprovalRequired: false,

          annualAwardApprovalRequired: true,

          refreshAfterAwardApproval: true,
        },

        activity: {

          yahooRequests: 0,

          databaseReads: 0,

          databaseWrites: 0,

          publicationAttempts: 0,

          emailsSent: 0,
        },
      },

      {

        status: 200,

        headers: RESPONSE_HEADERS,
      }
    );

  } catch {

    console.error(
      "Historical refresh readiness check failed."
    );

    return NextResponse.json(

      {

        error:
          "Historical refresh readiness check failed.",
      },

      {

        status: 500,

        headers: RESPONSE_HEADERS,
      }
    );
  }
}
