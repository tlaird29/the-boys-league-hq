import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCommissionerWorkflowReadiness, approvalQueueState } from "../lib/commissioner-workflow-readiness";
const jobConfig = JSON.parse(readFileSync("vercel.json", "utf8"));
const blocked = { ready: false, blockers: ["authorization missing"] };
const reviewBlocked = { ...blocked, registrationEnabled: false, approvalEnabled: false };
const fixture = {
  jobs: jobConfig.crons as { path: string; schedule: string }[],
  newsletter: { ready: false, blockers: ["processing-authorization", "wednesday-delivery-window"] },
  newsletterPublicationEnabled: false,
  notifications: blocked,
  maintenanceExecutionEnabled: false,
  annual: reviewBlocked,
  video: reviewBlocked,
  videoPlaybackConfigured: false,
  awardsPublicationEnabled: false,
  videoPublicationEnabled: false,
  publishedPlaybackEnabled: false,
  documentaryExecutionEnabled: false,
  documentaryBlockers: ["renderer missing"],
  rollover: blocked,
};
const actual = buildCommissionerWorkflowReadiness(fixture);
assert.equal(actual.weeklyScheduled, true);
assert.equal(actual.maintenanceScheduled, true);
assert.equal(actual.finaleScheduled, true);
assert.equal(actual.newsletterWindowOpen, false);
assert.equal(actual.newsletterThursdayReminderConnected, false);
assert.equal(actual.readyStages, 0);
assert.equal(actual.totalStages, 10);
assert.equal(actual.executionVerified, false);
assert.equal(actual.historicalNewsletterBackfillEnabled, false);
assert.equal(actual.automaticApprovalEnabled, false);
assert.equal(actual.workflows[0].stages[0].blockers.includes("wednesday-delivery-window"), false);
console.log("PASS: actual cron names, closed authorization gates, no false delivery claims");

const ready = { ready: true, blockers: [] };
const reviewReady = { ...ready, registrationEnabled: true, approvalEnabled: true };
const hypothetical = buildCommissionerWorkflowReadiness({
  ...fixture,
  newsletter: { ready: false, blockers: ["wednesday-delivery-window"] },
  newsletterPublicationEnabled: true,
  notifications: ready,
  maintenanceExecutionEnabled: true,
  annual: reviewReady,
  video: reviewReady,
  videoPlaybackConfigured: true,
  awardsPublicationEnabled: true,
  videoPublicationEnabled: true,
  publishedPlaybackEnabled: true,
  documentaryExecutionEnabled: true,
  documentaryBlockers: [],
  rollover: ready,
});
assert.equal(hypothetical.newsletterWindowOpen, false);
assert.equal(hypothetical.workflows[0].stages[0].ready, true);
assert.equal(hypothetical.workflows[0].stages[2].ready, false);
assert.equal(hypothetical.readyStages, hypothetical.totalStages - 1);
assert.equal(hypothetical.executionVerified, false);
assert.equal(hypothetical.automaticApprovalEnabled, false);
console.log("PASS: time-window separation and no fabricated Thursday reminder connection");

const missing = buildCommissionerWorkflowReadiness({
  ...fixture,
  jobs: fixture.jobs.filter(job => job.path !== "/api/cron/commissioner-maintenance"),
  notifications: ready,
  maintenanceExecutionEnabled: true,
});
assert.equal(missing.maintenanceScheduled, false);
assert.equal(missing.workflows[3].stages[0].ready, false);
const duplicate = buildCommissionerWorkflowReadiness({
  ...fixture,
  jobs: [...fixture.jobs, { path: "/api/cron/commissioner-maintenance", schedule: "0 15 * * *" }],
});
assert.equal(duplicate.maintenanceScheduled, false);
assert.equal(approvalQueueState(false, false), "blocked");
assert.equal(approvalQueueState(false, true), "blocked");
assert.equal(approvalQueueState(true, false), "unavailable");
assert.equal(approvalQueueState(true, true), "available");
console.log("PASS: missing and duplicate schedules; queue failure distinct from empty queue");

const page = readFileSync("app/commissioner/automation/page.tsx", "utf8");
const approval = readFileSync("app/commissioner/approvals/page.tsx", "utf8");
const weeklyRoute = readFileSync("app/api/cron/weekly-update/route.ts", "utf8");
const maintenanceRoute = readFileSync("app/api/cron/commissioner-maintenance/route.ts", "utf8");
assert.ok(page.indexOf("if (!user)") >= 0 && page.indexOf("if (!user)") < page.indexOf("const workflow = buildCommissionerWorkflowReadiness"));
for (const getter of [
  "getNewsletterCronReadiness()", "getCommissionerNotificationReadiness()", "getCommissionerMaintenanceStatus()",
  "getAnnualAwardApprovalReadiness()", "getSeasonVideoServiceReadiness()", "getApprovedFinalePublicationReadiness()",
  "getPublishedDocumentaryReadiness()", "getSeasonRolloverReadiness()", "getDocumentaryCoordinatorStatus()",
]) assert.ok(page.includes(getter), getter);
assert.ok(!page.includes("/api/cron/commissioner-reminders"));
assert.ok(page.includes("NEWSLETTER_VERIFIED_PUBLICATION"));
assert.ok(approval.includes("QUEUE UNAVAILABLE"));
assert.ok(approval.indexOf("if (!user)") < approval.indexOf("await loadCommissionerApprovalTasks("));
assert.ok(weeklyRoute.includes('weekday !== "Wednesday"'));
assert.ok(maintenanceRoute.includes('task.category === "annual-awards"'));
assert.ok(maintenanceRoute.includes('task.category === "season-video"'));
assert.ok(maintenanceRoute.includes("currentNewsletter: null"));
for (const token of ["fetch(", ".insert(", ".update(", ".delete(", "runNewsletterCron(", "dispatchCommissionerNotification(", "processApprovedFinalePublications("]) {
  assert.ok(!page.includes(token), token);
}
console.log("PASS: real service readiness wiring, guarded pages, no execution operations");
console.log("SUCCESS: A2.4–A2.5 workflow readiness verified");
