import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  db,
} from "../../../../lib/yahoo";

import {
  getCommissionerMaintenanceStatus,
} from "../../../../lib/commissioner-maintenance-service";

import {
  getCommissionerNotificationReadiness,
  loadCommissionerApprovalTasks,
  dispatchCommissionerNotification,
} from "../../../../lib/commissioner-approval-notifications";

import {
  planCommissionerReminders,
} from "../../../../lib/commissioner-reminder-coordinator";

import {
  getApprovalTaskKey,
} from "../../../../lib/commissioner-approval-schedule";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 60;

const MAINTENANCE_POLICY =
  Object.freeze({
    notificationCoordinatorConnected: true,

    annualAwardNotificationsConnected: true,

    finalDocumentaryNotificationsConnected: true,

    automaticDeliveryVerified: false,

    automaticExecutionEnabled: false,

    maximumNotificationAttemptsPerRun: 1,

    historicalNewsletterBackfillEnabled: false,

    weeklyNewsletterDeliveryHandledSeparately: true,

    automaticApprovalEnabled: false,

    automaticPublicationEnabled: false,

    maximumAutomaticSpendingCents: 0,
  });

const HEADERS = {
  "Cache-Control":
    "no-store, max-age=0",

  "X-Content-Type-Options":
    "nosniff",
};

function authorized(
  request: NextRequest
): boolean {

  const secret =
    process.env.CRON_SECRET;

  if (!secret) {
    return false;
  }

  const supplied =
    Buffer.from(
      request.headers.get(
        "authorization"
      ) ?? "",
      "utf8"
    );

  const expected =
    Buffer.from(
      `Bearer ${secret}`,
      "utf8"
    );

  return (
    supplied.length === expected.length &&
    timingSafeEqual(
      supplied,
      expected
    )
  );
}

export async function GET(
  request: NextRequest
) {

  if (!authorized(request)) {
    return NextResponse.json(
      {
        status: "unauthorized",
      },
      {
        status: 401,
        headers: HEADERS,
      }
    );
  }

  const now =
    new Date();

  const baseline =
    getCommissionerMaintenanceStatus();

  const readiness =
    getCommissionerNotificationReadiness();

  const executionEnabled =
    readiness.ready &&
    MAINTENANCE_POLICY
      .automaticDeliveryVerified &&
    MAINTENANCE_POLICY
      .automaticExecutionEnabled;

  if (!executionEnabled) {

    return NextResponse.json(
      {
        status: "ok",

        checkedAt:
          now.toISOString(),

        ...baseline,

        policy:
          MAINTENANCE_POLICY,

        notificationExecution: {
          status:
            "awaiting-activation",

          enabled:
            false,

          blockers:
            readiness.blockers,

          attempted:
            0,

          accepted:
            0,
        },
      },
      {
        status: 200,
        headers: HEADERS,
      }
    );
  }

  let notificationAttempts = 0;
  let emailsAccepted = 0;

  try {

    const client =
      db();

    const loaded =
      await loadCommissionerApprovalTasks(
        client
      );

    // Weekly newsletter delivery stays in its
    // dedicated forward-only Wednesday workflow.
    // This maintenance job only handles annual
    // award and documentary approval notifications.

    const tasks =
      loaded.filter(task =>
        task.category === "annual-awards" ||
        task.category === "season-video"
      );

    const plan =
      planCommissionerReminders({
        tasks,
        currentNewsletter: null,
        now,
      });

    if (plan.status === "blocked") {
      return NextResponse.json(
        {
          ...baseline,

          status:
            "blocked",

          checkedAt:
            now.toISOString(),

          policy:
            MAINTENANCE_POLICY,

          notificationExecution: {
            status:
              "reconciliation-required",

            blockers:
              plan.blockers,

            attempted:
              0,

            accepted:
              0,
          },
        },
        {
          status: 409,
          headers: HEADERS,
        }
      );
    }

    let deliveryStatus =
      "nothing-due";

    for (
      const notification
      of plan.notifications
    ) {

      if (
        notificationAttempts >=
          MAINTENANCE_POLICY
            .maximumNotificationAttemptsPerRun
      ) {
        break;
      }

      const task =
        tasks.find(candidate =>
          getApprovalTaskKey(candidate) ===
            notification.taskKey
        );

      if (!task) {
        continue;
      }

      // Existing claimed and uncertain deliveries
      // must be reconciled, not blindly repeated.

      const existing =
        await client
          .from(
            "commissioner_approval_notifications"
          )
          .select("status")
          .eq(
            "task_key",
            notification.taskKey
          )
          .eq(
            "kind",
            notification.kind
          )
          .maybeSingle();

      if (existing.error) {
        deliveryStatus =
          "reconciliation-required";

        break;
      }

      if (existing.data) {
        if (
          existing.data.status === "claimed" ||
          existing.data.status === "uncertain"
        ) {
          deliveryStatus =
            "reconciliation-required";
        }

        continue;
      }

      notificationAttempts += 1;

      const delivery =
        await dispatchCommissionerNotification(
          client,
          task
        );

      deliveryStatus =
        delivery.status;

      emailsAccepted +=
        delivery.emailsAccepted;
    }

    return NextResponse.json(
      {
        ...baseline,

        status: "ok",

        mode:
          "notification-execution",

        checkedAt:
          now.toISOString(),

        policy:
          MAINTENANCE_POLICY,

        productionExecutionEnabled:
          true,

        reminders: {
          ...baseline.reminders,

          trustedApprovalQueueConnected:
            true,

          verifiedDeliveryHistoryConnected:
            true,

          automaticDeliveryEnabled:
            true,
        },

        notificationExecution: {
          status:
            deliveryStatus,

          enabled:
            true,

          attempted:
            notificationAttempts,

          accepted:
            emailsAccepted,
        },

        databaseWrites:
          notificationAttempts > 0
            ? null
            : 0,

        emailsSent:
          emailsAccepted,

        automaticApprovals:
          0,

        historicalNewsletterJobs:
          0,

        automaticPublicationEnabled:
          false,
      },
      {
        status: 200,
        headers: HEADERS,
      }
    );

  } catch {

    console.error(
      "Commissioner maintenance execution could not be confirmed."
    );

    return NextResponse.json(
      {
        ...baseline,

        status:
          "reconciliation-required",

        checkedAt:
          now.toISOString(),

        policy:
          MAINTENANCE_POLICY,

        notificationExecution: {
          enabled: true,

          attempted:
            notificationAttempts,

          accepted:
            emailsAccepted,
        },

        databaseWrites:
          notificationAttempts > 0
            ? null
            : 0,

        emailsSent:
          emailsAccepted,

        automaticApprovals:
          0,

        historicalNewsletterJobs:
          0,
      },
      {
        status: 503,
        headers: HEADERS,
      }
    );
  }
}