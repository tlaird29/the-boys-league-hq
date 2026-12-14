
import {
  evaluateApprovalNotification,
  getApprovalReviewUrl,
  getApprovalTaskKey,
  validApprovalTask,
  APPROVAL_RESPONSIBILITIES,
  type CommissionerApprovalTask,
} from "./commissioner-approval-schedule";

export const COMMISSIONER_REMINDER_POLICY =
  Object.freeze({
    timezone: "America/Boise",
    maximumRemindersPerRevision: 1,
    commissionerOnly: true,
    historicalNewsletterRemindersEnabled: false,
    separateScriptApprovalRequired: false,
    automaticApprovalEnabled: false,
    productionDeliveryEnabled: false,
  });

export function planCommissionerReminders(
  input: {
    tasks: readonly CommissionerApprovalTask[];
    currentNewsletter: {
      season: number;
      week: number;
    } | null;
    now?: Date;
  }
) {
  const now = input.now ?? new Date();

  const notifications: Array<{
    taskKey: string;
    notificationKey: string;
    category: CommissionerApprovalTask["category"];
    season: number;
    week: number | null;
    revision: string;
    kind: "initial" | "reminder";
    subject: string;
    reviewUrl: string;
  }> = [];

  const blockers: string[] = [];

  const seen = new Set<string>();
  const pendingSubjects = new Set<string>();

  for (const task of input.tasks) {
    if (!validApprovalTask(task)) {
      blockers.push("Invalid approval task.");
      continue;
    }

    const key = getApprovalTaskKey(task);

    if (seen.has(key)) {
      blockers.push(
        "Duplicate approval task."
      );
    }

    seen.add(key);

    if (task.status === "pending") {
      const subject = JSON.stringify([
        task.category,
        task.season,
        task.week,
      ]);

      if (pendingSubjects.has(subject)) {
        blockers.push(
          "Multiple pending revisions require reconciliation."
        );
      }

      pendingSubjects.add(subject);
    }
  }

  if (
    !Number.isFinite(now.getTime()) ||
    blockers.length > 0
  ) {
    return {
      status: "blocked" as const,
      blockers,
      notifications: [],
      emailsSent: 0,
      automaticApprovals: 0,
    };
  }

  for (const task of input.tasks) {

    if (
      task.category === "newsletter" &&
      (
        !input.currentNewsletter ||
        task.season !==
          input.currentNewsletter.season ||
        task.week !==
          input.currentNewsletter.week
      )
    ) {
      continue;
    }

    const decision =
      evaluateApprovalNotification(
        task,
        now
      );

    if (
      !decision.due ||
      !decision.kind ||
      !decision.notificationKey
    ) {
      continue;
    }

    const title =
      APPROVAL_RESPONSIBILITIES[
        task.category
      ].title;

    const edition =
      task.category === "newsletter"
        ? `${task.season} Week ${task.week}`
        : String(task.season);

    notifications.push({
      taskKey: getApprovalTaskKey(task),
      notificationKey:
        decision.notificationKey,
      category: task.category,
      season: task.season,
      week: task.week,
      revision: task.revision,
      kind: decision.kind,
      subject:
        `${decision.kind === "reminder" ? "Reminder" : "Approval Required"}: ${edition} ${title}`,
      reviewUrl:
        getApprovalReviewUrl(task),
    });
  }

  return {
    status: "prepared" as const,
    blockers: [],
    notifications,
    emailsSent: 0,
    automaticApprovals: 0,
  };
}
