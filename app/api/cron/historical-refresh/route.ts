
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

import {
  getHistoricalPublisherDatabaseRuntime,
} from "../../../../lib/historical-publisher-database-runtime";

import {
  createHistoricalRefreshDataProviders,
} from "../../../../lib/historical-refresh-data-provider";

import {
  loadHistoricalScheduledConfiguration,
} from "../../../../lib/historical-scheduled-configuration";

import {
  runScheduledHistoricalRefresh,
} from "../../../../lib/historical-scheduled-runtime";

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

    const databaseEnabled =
      process.env.HISTORICAL_DATABASE_ENABLED ===
        "true";

    const schedule = {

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
    };

    const commissioner = {

      refreshApprovalRequired: false,

      annualAwardApprovalRequired: true,

      refreshAfterAwardApproval: true,
    };

    if (

      !publicationAuthorized ||

      !productionEnabled ||

      !databaseEnabled ||

      !due

    ) {

      return NextResponse.json(

        {

          job: "historical-refresh",

          executionMode:
            "readiness-check-only",

          status:

            !publicationAuthorized

              ? "blocked"

              : !productionEnabled ||
                !databaseEnabled

                ? "disabled"

                : "not-due",

          schedule,

          authorization: {

            historicalPublicationAuthorized:
              publicationAuthorized,

            productionEnabled,

            runtimeConnected: false,

            readyForExecution: false,
          },

          commissioner,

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
    }

    const database =
      getHistoricalPublisherDatabaseRuntime();

    const authorizationReference =
      process.env.HISTORICAL_AUTHORIZATION_REFERENCE
        ?.trim();

    if (

      !database ||

      !authorizationReference

    ) {

      return NextResponse.json(

        {

          job: "historical-refresh",

          status: "failed",

          executionMode:
            "configuration-check",

          schedule,

          authorization: {

            historicalPublicationAuthorized:
              publicationAuthorized,

            productionEnabled,

            runtimeConnected: false,

            readyForExecution: false,
          },

          commissioner,

          error:
            "Historical runtime configuration unavailable.",
        },

        {

          status: 503,

          headers: RESPONSE_HEADERS,
        }
      );
    }

    const providers =
      createHistoricalRefreshDataProviders(

        policy.permissions,

        authorizationReference,

        database.automationExecutor
      );

    const result =
      await runScheduledHistoricalRefresh(

        () =>
          loadHistoricalScheduledConfiguration(
            providers
          ),

        now
      );

    return NextResponse.json(

      {

        job: "historical-refresh",

        executionMode:
          "scheduled-runtime",

        status:
          result.status,

        schedule,

        authorization: {

          historicalPublicationAuthorized:
            publicationAuthorized,

          productionEnabled,

          runtimeConnected: true,

          readyForExecution:
            result.status !== "failed" &&
            result.status !== "blocked",
        },

        commissioner,

        execution: {

          scheduledStatus:
            result.scheduled?.status ?? null,

          publishedRevision:
            result.scheduled?.revision ?? null,

          queue:
            result.queue,
        },
      },

      {

        status:
          result.status === "failed"
            ? 503
            : 200,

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