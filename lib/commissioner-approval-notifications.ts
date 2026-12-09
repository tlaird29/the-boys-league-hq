
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  APPROVAL_RESPONSIBILITIES,
  evaluateApprovalNotification,
  getApprovalReviewUrl,
  getApprovalTaskKey,
  validApprovalTask,
  type CommissionerApprovalTask,
} from "./commissioner-approval-schedule";

export const COMMISSIONER_NOTIFICATION_POLICY = {
  verifiedSourceIntegration: false,
  verifiedDeliveryIntegration: false,
  automaticDeliveryEnabled: false,
  commissionerOnly: true,
  maximumRemindersPerRevision: 1,
} as const;

export function getCommissionerNotificationReadiness() {
  const access =
    getHistoricalAccessPolicy();

  const blockers: string[] = [];

  if (
    !access.permissions.newsletterDelivery ||
    !access.permissions.leaguePublication
  ) {
    blockers.push(
      "Authorized notification delivery is unavailable."
    );
  }

  if (
    !COMMISSIONER_NOTIFICATION_POLICY
      .verifiedSourceIntegration
  ) {
    blockers.push(
      "Approval source integration requires verification."
    );
  }

  if (
    !COMMISSIONER_NOTIFICATION_POLICY
      .verifiedDeliveryIntegration
  ) {
    blockers.push(
      "Notification delivery requires verification."
    );
  }

  if (
    !COMMISSIONER_NOTIFICATION_POLICY
      .automaticDeliveryEnabled ||
    process.env.COMMISSIONER_REMINDERS !==
      "enabled"
  ) {
    blockers.push(
      "Automatic reminders are disabled."
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
    commissionerOnly: true,
  };
}

export async function loadCommissionerApprovalTasks(
  client: SupabaseClient
): Promise<CommissionerApprovalTask[]> {
  const { data, error } = await client
    .from("commissioner_approval_tasks")
    .select(`
      task_key,
      category,
      season,
      week,
      revision,
      verified,
      status,
      ready_at,
      commissioner_approval_notifications (
        kind,
        status,
        accepted_at
      )
    `)
    .eq("status", "pending")
    .eq("verified", true)
    .order("ready_at", {
      ascending: true,
    })
    .limit(100);

  if (error) {
    throw new Error(
      "Unable to load approval queue."
    );
  }

  return (data ?? []).map(row => {
    const notifications =
      row.commissioner_approval_notifications;

    const accepted = (kind: string) =>
      notifications.find(
        item =>
          item.kind === kind &&
          item.status === "accepted"
      )?.accepted_at ?? null;

    const task: CommissionerApprovalTask = {
      category: row.category,
      season: row.season,
      week: row.week,
      revision: row.revision,
      verified: row.verified,
      status: row.status,
      readyAt: row.ready_at,

      initialNotificationAt:
        accepted("initial"),

      reminderNotificationAt:
        accepted("reminder"),
    };

    if (
      !validApprovalTask(task) ||
      getApprovalTaskKey(task) !==
        row.task_key
    ) {
      throw new Error(
        "Invalid approval queue identity."
      );
    }

    return task;
  });
}

export function buildCommissionerApprovalEmail(
  task: CommissionerApprovalTask,
  kind: "initial" | "reminder"
) {
  const responsibility =
    APPROVAL_RESPONSIBILITIES[task.category];

  const edition =
    task.week === null
      ? `${task.season} Season`
      : `${task.season} • Week ${task.week}`;

  const subject =
    kind === "reminder"
      ? `Reminder: ${responsibility.title} approval pending`
      : `Approval Required: ${responsibility.title} — ${edition}`;

  const url = getApprovalReviewUrl(task);

  const text = [
    "THE BOYS LEAGUE HQ",
    "",
    responsibility.title.toUpperCase(),
    edition,
    "",
    kind === "reminder"
      ? "This revision is still awaiting your approval."
      : "A verified revision is ready for your review.",
    "",
    responsibility.description,
    "",
    `Review: ${url}`,
    "",
    "Sign in to Commissioner HQ before approving.",
    "Publication requires the current revision's approval.",
    "",
    "ICE TF UP!",
  ].join("\n");

  return {
    subject,
    text,
  };
}

export async function dispatchCommissionerNotification(
  client: SupabaseClient,
  task: CommissionerApprovalTask
) {
  const readiness =
    getCommissionerNotificationReadiness();

  if (!readiness.ready) {
    return {
      status: "blocked",
      emailsAccepted: 0,
    };
  }

  const notification =
    evaluateApprovalNotification(task);

  if (
    !notification.due ||
    !notification.kind ||
    !notification.notificationKey
  ) {
    return {
      status: "not-due",
      emailsAccepted: 0,
    };
  }

  const apiKey =
    process.env.RESEND_API_KEY?.trim();

  const recipient =
    process.env.COMMISSIONER_EMAIL?.trim();

  const sender =
    process.env.RESEND_FROM_EMAIL?.trim();

  if (
    !apiKey ||
    !recipient ||
    !sender ||
    /[\r\n]/.test(sender) ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/
      .test(recipient)
  ) {
    return {
      status: "configuration-required",
      emailsAccepted: 0,
    };
  }

  const taskKey = getApprovalTaskKey(task);

  const kind = notification.kind;

  const { data: claimed, error: claimError } =
    await client.rpc(
      "claim_commissioner_notification",
      {
        p_task_key: taskKey,
        p_kind: kind,
      }
    );

  if (claimError) {
    return {
      status: "claim-failed",
      emailsAccepted: 0,
    };
  }

  if (claimed !== true) {
    return {
      status: "already-claimed",
      emailsAccepted: 0,
    };
  }

  let messageId: string | null = null;

  try {
    const { data: current, error } =
      await client
        .from("commissioner_approval_tasks")
        .select("status, verified, revision")
        .eq("task_key", taskKey)
        .maybeSingle();

    if (
      error ||
      !current ||
      current.status !== "pending" ||
      current.verified !== true ||
      current.revision !== task.revision
    ) {
      throw new Error(
        "Approval task is no longer current."
      );
    }

    const email =
      buildCommissionerApprovalEmail(
        task,
        kind
      );

    const response = await fetch(
      "https://api.resend.com/emails",
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",

          "Idempotency-Key":
            notification.notificationKey,
        },

        body: JSON.stringify({
          from: sender,
          to: [recipient],
          subject: email.subject,
          text: email.text,
        }),

        cache: "no-store",

        signal:
          AbortSignal.timeout(20000),
      }
    );

    if (!response.ok) {
      throw new Error(
        "Notification provider rejected request."
      );
    }

    const receipt = await response.json();

    if (
      typeof receipt?.id !== "string" ||
      !receipt.id.trim() ||
      receipt.id.length > 200
    ) {
      throw new Error(
        "Notification receipt is invalid."
      );
    }

    messageId = receipt.id;

  } catch {
    // Never blindly retry an uncertain delivery.
  }

  const { data: recorded, error } =
    await client.rpc(
      "finish_commissioner_notification",
      {
        p_task_key: taskKey,
        p_kind: kind,
        p_message_id: messageId,
      }
    );

  return {
    status:
      error || recorded !== true
        ? "reconciliation-required"
        : messageId
          ? "accepted"
          : "uncertain",

    emailsAccepted: messageId ? 1 : 0,
  };
}
