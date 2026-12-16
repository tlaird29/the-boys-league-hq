import { createHash } from "node:crypto";

export type ApprovalCategory =
  | "newsletter"
  | "annual-awards"
  | "season-video";

export const COMMISSIONER_APPROVAL_POLICY = {
  version: "1.1.0",
  timezone: "America/Boise",
  newsletterDay: "Wed",
  newsletterReminderDay: "Thu",
  annualReminderHours: 48,
  maximumRemindersPerRevision: 1,
  commissionerOnly: true,
  automaticApprovalEnabled: false,
  automaticDeliveryEnabled: false,
} as const;

export const APPROVAL_RESPONSIBILITIES = {
  newsletter: {
    title: "Weekly Newsletter",
    href: "/commissioner/newsletters",
    frequency: "Weekly during the fantasy season",
    initialNotification:
      "Wednesday when ready",
    reminder:
      "Thursday morning if pending",
    description:
      "Review the weekly newspaper, request changes if needed, and approve publication.",
  },

  "annual-awards": {
    title: "Annual Awards",
    href: "/commissioner/season-finales",
    frequency:
      "Once per completed season",
    initialNotification:
      "After championship finalization",
    reminder:
      "48 hours after notification",
    description:
      "Review annual awards and manager superlatives before publication.",
  },

  "season-video": {
    title: "Season Recap Video",
    href: "/commissioner/documentaries",
    frequency:
      "Once per completed season",
    initialNotification:
      "When the finished video is ready",
    reminder:
      "48 hours after notification",
    description:
      "Watch the finished documentary and approve the exact video revision.",
  },
} as const;

export type CommissionerApprovalTask = {
  category: ApprovalCategory;
  season: number;
  week: number | null;
  revision: string;
  readyAt: string;

  status:
    | "pending"
    | "approved"
    | "published"
    | "superseded";

  verified: boolean;

  initialNotificationAt:
    string | null;

  reminderNotificationAt:
    string | null;
};

export function validApprovalTask(
  task: CommissionerApprovalTask
): boolean {

  return (
    !!task &&
    Object.prototype.hasOwnProperty.call(
      APPROVAL_RESPONSIBILITIES,
      task.category
    ) &&
    Number.isInteger(task.season) &&
    task.season >= 2020 &&
    task.season <= 2100 &&
    typeof task.revision === "string" &&
    /^[a-f0-9]{64}$/.test(task.revision) &&
    Number.isFinite(Date.parse(task.readyAt)) &&
    (
      task.category === "newsletter"
        ? Number.isInteger(task.week) &&
          Number(task.week) >= 1 &&
          Number(task.week) <= 18

        : task.week === null
    ) &&
    [
      "pending",
      "approved",
      "published",
      "superseded",
    ].includes(task.status)
  );
}

export function getApprovalTaskKey(
  task: CommissionerApprovalTask
): string {

  if (!validApprovalTask(task)) {
    throw new Error(
      "Invalid approval task."
    );
  }

  return createHash("sha256")
    .update(
      JSON.stringify([
        task.category,
        task.season,
        task.week,
        task.revision,
      ])
    )
    .digest("hex");
}

function localDate(
  date: Date
): string {

  const parts =
    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: "America/Boise",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(date);

  const get = (type: string) =>
    parts.find(
      part => part.type === type
    )?.value;

  return (
    `${get("year")}-` +
    `${get("month")}-` +
    `${get("day")}`
  );
}

function nextThursday(
  date: Date
): string {

  const local =
    localDate(date);

  const cursor =
    new Date(
      `${local}T12:00:00Z`
    );

  do {
    cursor.setUTCDate(
      cursor.getUTCDate() + 1
    );

  } while (
    cursor.getUTCDay() !== 4
  );

  return cursor
    .toISOString()
    .slice(0, 10);
}

function localHour(
  date: Date
): number {

  return Number(
    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: "America/Boise",
        hour: "2-digit",
        hourCycle: "h23",
      }
    ).format(date)
  );
}

export function getApprovalReviewUrl(
  task: CommissionerApprovalTask
): string {

  if (!validApprovalTask(task)) {
    throw new Error(
      "Invalid approval task."
    );
  }

  // Keep the original Documentary HQ workspace.
  // Revision-specific approval emails open the
  // private final-video review page instead.

  const path =
    task.category === "season-video"
      ? "/commissioner/documentaries/final-review"
      : APPROVAL_RESPONSIBILITIES[
          task.category
        ].href;

  const url = new URL(
    path,
    "https://the-boys-league-hq.vercel.app"
  );

  url.searchParams.set(
    "year",
    String(task.season)
  );

  url.searchParams.set(
    "revision",
    task.revision
  );

  if (task.week !== null) {
    url.searchParams.set(
      "week",
      String(task.week)
    );
  }

  return url.toString();
}

export function evaluateApprovalNotification(
  task: CommissionerApprovalTask,
  now = new Date()
) {

  const stop =
    (reason: string) => ({
      due: false as const,
      kind: null,
      notificationKey: null,
      reason,
    });

  if (
    !Number.isFinite(now.getTime()) ||
    !validApprovalTask(task) ||
    task.verified !== true ||
    task.status !== "pending"
  ) {
    return stop(
      "No verified pending approval."
    );
  }

  const readyAt =
    Date.parse(task.readyAt);

  if (readyAt > now.getTime()) {
    return stop(
      "Task is not ready."
    );
  }

  const due = (
    kind: "initial" | "reminder"
  ) => ({
    due: true as const,

    kind,

    notificationKey:
      `boys-approval-${getApprovalTaskKey(task)}-${kind}`,

    reason:
      "Commissioner review required.",
  });

  if (
    task.initialNotificationAt === null
  ) {

    if (
      task.reminderNotificationAt !== null
    ) {
      return stop(
        "Invalid notification history."
      );
    }

    return due("initial");
  }

  const initial = Date.parse(
    task.initialNotificationAt
  );

  if (
    !Number.isFinite(initial) ||
    initial < readyAt ||
    initial > now.getTime()
  ) {
    return stop(
      "Invalid notification timestamp."
    );
  }

  if (
    task.reminderNotificationAt !== null
  ) {
    return stop(
      "Reminder already recorded."
    );
  }

  if (
    task.category === "newsletter"
  ) {

    const reminderDate =
      nextThursday(
        new Date(initial)
      );

    const today =
      localDate(now);

    if (
      today < reminderDate ||
      (
        today === reminderDate &&
        localHour(now) < 8
      )
    ) {
      return stop(
        "Thursday reminder is not due."
      );
    }

    return due("reminder");
  }

  const elapsedHours =
    (now.getTime() - initial) /
      3600000;

  if (
    elapsedHours <
      COMMISSIONER_APPROVAL_POLICY
        .annualReminderHours
  ) {
    return stop(
      "48-hour reminder is not due."
    );
  }

  return due("reminder");
}