
import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  getCommissionerNotificationReadiness,
} from "../../../lib/commissioner-approval-notifications";

import {
  APPROVAL_RESPONSIBILITIES,
} from "../../../lib/commissioner-approval-schedule";

import vercelConfig from "../../../vercel.json";
import { buildCommissionerWorkflowReadiness } from "../../../lib/commissioner-workflow-readiness";
import { getNewsletterCronReadiness } from "../../../lib/newsletter-cron-coordinator";
import { getNewsletterAuthorization } from "../../../lib/newsletter-authorization";
import { getCommissionerMaintenanceStatus } from "../../../lib/commissioner-maintenance-service";
import { getAnnualAwardApprovalReadiness } from "../../../lib/annual-award-approval-service";
import { getSeasonVideoServiceReadiness } from "../../../lib/season-video-review-service";
import { getApprovedFinalePublicationReadiness } from "../../../lib/approved-finale-publication-service";
import { getPublishedDocumentaryReadiness } from "../../../lib/published-documentary-service";
import { getDocumentaryCoordinatorStatus } from "../../../lib/documentary-coordinator";
import { getSeasonRolloverReadiness } from "../../../lib/automatic-season-rollover-service";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

const JOB_DETAILS: Record<
  string,
  {
    title: string;
    purpose: string;
  }
> = {
  "/api/cron/weekly-update": {
    title: "Weekly Newspaper",
    purpose:
      "Weekly league processing and newsletter coordination.",
  },
  "/api/cron/blti-refresh": {
    title: "Trade Hub Refresh",
    purpose:
      "Player valuation refresh coordination.",
  },
  "/api/cron/season-finale": {
    title: "Season Finale",
    purpose:
      "Postseason and documentary coordination.",
  },
  "/api/cron/historical-refresh": {
    title: "Historical Refresh",
    purpose:
      "Historical ingestion and archive coordination.",
  },
  "/api/cron/commissioner-maintenance": {
    title: "Commissioner Maintenance",
    purpose:
      "Annual award and final-video notification coordination; readiness checks.",
  },
  "/api/cron/blti-player-catalog": {
    title: "BLTI Player Catalog",
    purpose: "Independent player identity refresh.",
  },
  "/api/cron/blti-nfl-performance": {
    title: "BLTI NFL Performance",
    purpose: "Independent player performance evidence.",
  },
  "/api/cron/blti-valuations": {
    title: "BLTI Valuations",
    purpose: "Independent experimental valuation refresh.",
  },
};

function describeCron(schedule: string) {
  const parts = schedule.trim().split(/\s+/);

  if (
    parts.length !== 5 ||
    parts[0] !== "0" ||
    !/^\d+$/.test(parts[1]) ||
    parts[2] !== "*" ||
    parts[3] !== "*" ||
    !["*", "3"].includes(parts[4])
  ) {
    return {
      frequency: "Custom schedule",
      local: schedule,
    };
  }

  const utcHour = Number(parts[1]);

  if (utcHour < 0 || utcHour > 23) {
    return {
      frequency: "Custom schedule",
      local: schedule,
    };
  }

  const format = (hour: number) => {
    const normalized =
      (hour + 24) % 24;

    const suffix =
      normalized >= 12 ? "PM" : "AM";

    return `${normalized % 12 || 12}:00 ${suffix}`;
  };

  return {
    frequency:
      parts[4] === "3"
        ? "Wednesday (UTC)"
        : "Daily",

    local:
      `${format(utcHour - 7)} MST / ` +
      `${format(utcHour - 6)} MDT`,
  };
}

export default async function AutomationPage() {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <div className="kicker">
          THE BOYS • COMMISSIONER
        </div>

        <h1>COMMISSIONER SIGN IN REQUIRED</h1>

        <Link href="/login" className="button">
          Commissioner Sign In
        </Link>
      </main>
    );
  }

  const reminders =
    getCommissionerNotificationReadiness();

  const jobs = vercelConfig.crons;

  const finale = getApprovedFinalePublicationReadiness();
  const documentary = getDocumentaryCoordinatorStatus();
  const workflow = buildCommissionerWorkflowReadiness({
    jobs,
    newsletter: getNewsletterCronReadiness(),
    newsletterPublicationEnabled: getNewsletterAuthorization().publicationEnabled &&
      process.env.NEWSLETTER_VERIFIED_DELIVERY === "enabled" &&
      process.env.NEWSLETTER_VERIFIED_PUBLICATION === "enabled",
    notifications: reminders,
    maintenanceExecutionEnabled: getCommissionerMaintenanceStatus().productionExecutionEnabled,
    annual: getAnnualAwardApprovalReadiness(),
    video: getSeasonVideoServiceReadiness(),
    videoPlaybackConfigured: process.env.DOCUMENTARY_COMMISSIONER_PLAYBACK === "enabled",
    awardsPublicationEnabled: finale.awardsEnabled,
    videoPublicationEnabled: finale.documentariesEnabled,
    publishedPlaybackEnabled: getPublishedDocumentaryReadiness().playbackEnabled,
    documentaryExecutionEnabled: documentary.readyForExecution && documentary.productionActivationEnabled,
    documentaryBlockers: documentary.activationRequirements,
    rollover: getSeasonRolloverReadiness(),
  });

  return (
    <main className="shell automation-hq">

      <Link
        href="/commissioner"
        className="automation-back"
      >
        ← Commissioner HQ
      </Link>

      <div className="kicker">
        THE BOYS • SYSTEM MANAGEMENT
      </div>

      <h1>AUTOMATION & COSTS</h1>

      <p className="muted">
        Scheduled jobs, commissioner emails and
        service expenses in one location.
      </p>

      <section className="automation-panel">

        <h2>SCHEDULED JOBS</h2>

        <p className="automation-muted">
          These schedules are read from the
          repository configuration. A configured
          job is not proof of successful execution.
          Vercel may execute within the scheduled
          hour rather than at its exact start.
        </p>

        <div className="automation-table-wrap">

          <table className="automation-table">

            <thead>
              <tr>
                <th>Job</th>
                <th>Frequency</th>
                <th>Mountain Time</th>
              </tr>
            </thead>

            <tbody>
              {jobs.map(job => {
                const details =
                  JOB_DETAILS[job.path];

                const timing =
                  describeCron(job.schedule);

                return (
                  <tr key={job.path}>

                    <td>
                      <strong>
                        {details?.title ??
                          job.path}
                      </strong>

                      <span className="automation-small">
                        {details?.purpose ??
                          "Configured scheduled job"}
                      </span>

                      <code>
                        {job.schedule}
                      </code>
                    </td>

                    <td>{timing.frequency}</td>

                    <td>{timing.local}</td>

                  </tr>
                );
              })}
            </tbody>

          </table>

        </div>

        <div className="automation-actions">

          <a
            href="https://vercel.com/the-boys-01d0/the-boys-league-hq"
            target="_blank"
            rel="noreferrer"
            className="automation-button"
          >
            Open Vercel Project
          </a>

          <a
            href="https://github.com/tlaird29/the-boys-league-hq/actions"
            target="_blank"
            rel="noreferrer"
            className="automation-button"
          >
            View GitHub Checks
          </a>

        </div>

      </section>

      <section className="automation-panel">
        <h2>WORKFLOW READINESS</h2>
        <p className="automation-muted">
          {workflow.readyStages} of {workflow.totalStages} stage checks currently pass.
          This is configuration and policy readiness, not proof of execution or publication.
          Wednesday newsletter window: {workflow.newsletterWindowOpen ? "open" : "closed"}.
        </p>
        {workflow.workflows.map(item => (
          <details className="automation-details" key={item.id} open>
            <summary>{item.title} ({item.stages.filter(stage => stage.ready).length}/{item.stages.length} stage checks)</summary>
            {item.stages.map(stage => (
              <div className="automation-service" key={stage.label}>
                <div>
                  <strong>{stage.label}</strong>
                  {stage.blockers.length > 0 && (
                    <ul>{stage.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul>
                  )}
                </div>
                <span className="automation-status">{stage.ready ? "GATES PASS — NOT EXECUTION VERIFIED" : "BLOCKED"}</span>
              </div>
            ))}
            <Link href={item.href} className="automation-button" prefetch={false}>Review workspace</Link>
          </details>
        ))}
        <p className="automation-muted">
          This read-only view cannot send email, generate content, approve a revision,
          publish an edition or roll over a season.
        </p>
      </section>

      <section className="automation-panel">

        <div className="automation-heading">

          <h2>COMMISSIONER EMAILS</h2>

          <span className="automation-status">
            {workflow.workflows.find(item => item.id === "maintenance")?.stages[0]?.ready
              ? "GATES PASS — VERIFY DELIVERY"
              : "AUTOMATION NOT ACTIVATED"}
          </span>

        </div>

        <p className="automation-muted">
          Planned routine notifications are
          restricted to the three commissioner
          approval responsibilities.
        </p>

        <div className="automation-table-wrap">

          <table className="automation-table">

            <thead>
              <tr>
                <th>Approval</th>
                <th>Initial Email</th>
                <th>Reminder</th>
              </tr>
            </thead>

            <tbody>
              {Object.values(
                APPROVAL_RESPONSIBILITIES
              ).map(item => (
                <tr key={item.href}>
                  <td>
                    <strong>{item.title}</strong>
                  </td>

                  <td>
                    {item.initialNotification}
                  </td>

                  <td>{item.reminder}</td>
                </tr>
              ))}
            </tbody>

          </table>

        </div>

        {!workflow.maintenanceScheduled && (
          <p className="automation-warning">
            Commissioner-maintenance cron is not uniquely configured.
          </p>
        )}
        <p className="automation-muted">
          The maintenance cron handles annual award and season-video notifications,
          not weekly newsletter delivery. Thursday newsletter reminders are planned
          but do not yet have a verified scheduled execution path.
        </p>

        {reminders.blockers.length > 0 && (
          <details className="automation-details">

            <summary>
              View email activation requirements
            </summary>

            <ul>
              {reminders.blockers.map(
                blocker => (
                  <li key={blocker}>
                    {blocker}
                  </li>
                )
              )}
            </ul>

          </details>
        )}

        <div className="automation-actions">

          <Link
            href="/commissioner/test-email"
            className="automation-button"
            prefetch={false}
          >
            Test Email Connection
          </Link>

          <Link
            href="/commissioner/approvals"
            className="automation-button"
            prefetch={false}
          >
            Open Approval Center
          </Link>

        </div>

      </section>

      <section className="automation-panel">

        <h2>SERVICE COSTS</h2>

        <p className="automation-muted">
          Review actual provider usage through
          the existing monitoring tools and
          billing dashboards. This page does not
          estimate unverified balances or charges.
        </p>

        <div className="automation-service-list">

          <div className="automation-service">

            <div>
              <strong>AI Generation</strong>

              <span className="automation-small">
                Newsletter writing and media production
              </span>
            </div>

            <Link
              href="/commissioner/ai-costs"
              className="automation-button"
              prefetch={false}
            >
              View Usage
            </Link>

          </div>

          <div className="automation-service">

            <div>
              <strong>Resend</strong>

              <span className="automation-small">
                Commissioner email delivery
              </span>
            </div>

            <a
              href="https://resend.com"
              target="_blank"
              rel="noreferrer"
              className="automation-button"
            >
              Open Resend
            </a>

          </div>

          <div className="automation-service">

            <div>
              <strong>Vercel</strong>

              <span className="automation-small">
                Website hosting and scheduled functions
              </span>
            </div>

            <a
              href="https://vercel.com/the-boys-01d0/the-boys-league-hq"
              target="_blank"
              rel="noreferrer"
              className="automation-button"
            >
              Open Project
            </a>

          </div>

          <div className="automation-service">

            <div>
              <strong>Supabase</strong>

              <span className="automation-small">
                Database, authentication and storage
              </span>
            </div>

            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noreferrer"
              className="automation-button"
            >
              Open Dashboard
            </a>

          </div>

        </div>

      </section>

      <section className="automation-panel">

        <h2>OPERATING SAFEGUARDS</h2>

        <p className="automation-muted">
          Viewing this page does not run scheduled
          jobs, send emails, generate media,
          modify database records or initiate
          provider spending.
        </p>

        <Link
          href="/commissioner/production-audit"
          className="automation-button"
          prefetch={false}
        >
          View Activation Requirements
        </Link>

      </section>

      <style>{`
        .automation-hq {
          max-width: 1100px;
          min-width: 0;
          margin-inline: auto;
        }

        .automation-back {
          display: inline-block;
          color: #65d1a6;
          font-size: 13px;
          text-decoration: none;
          margin-bottom: 22px;
        }

        .automation-panel {
          background: #10271e;
          border: 1px solid #315747;
          border-radius: 10px;
          padding: 24px;
          margin: 20px 0;
          color: #edf7f1;
        }

        .automation-panel h2 {
          margin: 0 0 12px;
          font-size: 18px;
          color: #edf7f1;
        }

        .automation-muted {
          color: #b7c9be;
          font-size: 13px;
          line-height: 1.6;
        }

        .automation-table-wrap {
          overflow-x: auto;
          margin: 18px 0;
        }

        .automation-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 510px;
          font-size: 13px;
          color: #edf7f1;
        }

        .automation-table th {
          text-align: left;
          color: #65d1a6;
          font-size: 11px;
          letter-spacing: .5px;
          text-transform: uppercase;
          padding: 12px;
          border-bottom: 1px solid #315747;
        }

        .automation-table td {
          padding: 15px 12px;
          border-bottom: 1px solid #294639;
          vertical-align: top;
          line-height: 1.5;
        }

        .automation-table code {
          display: inline-block;
          margin-top: 6px;
          color: #8eac9b;
          font-size: 11px;
        }

        .automation-small {
          display: block;
          color: #a7bcb0;
          font-size: 11px;
          margin-top: 5px;
          line-height: 1.5;
        }

        .automation-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 18px;
        }

        .automation-button {
          display: inline-block;
          padding: 10px 13px;
          border: 1px solid #65d1a6;
          border-radius: 6px;
          color: #65d1a6;
          text-decoration: none;
          font-size: 12px;
          font-weight: 700;
          text-align: center;
          box-sizing: border-box;
        }

        .automation-button:hover {
          background: #65d1a6;
          color: #10271e;
        }

        .automation-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
        }

        .automation-status {
          background: #42391f;
          color: #f4d58a;
          font-size: 10px;
          font-weight: 800;
          padding: 7px 9px;
          border-radius: 5px;
        }

        .automation-warning {
          padding: 12px;
          background: #302c1e;
          border-left: 3px solid #c6a459;
          color: #f4d58a;
          font-size: 12px;
          line-height: 1.6;
        }

        .automation-details {
          margin-top: 15px;
          font-size: 12px;
          color: #b7c9be;
        }

        .automation-details summary {
          cursor: pointer;
          color: #65d1a6;
          font-weight: 700;
        }

        .automation-details li {
          margin: 7px 0;
        }

        .automation-service {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 16px 0;
          border-bottom: 1px solid #294639;
        }

        .automation-service:last-child {
          border-bottom: 0;
        }

        .automation-service strong {
          font-size: 14px;
        }

        @media (max-width: 650px) {
          .automation-panel {
            padding: 16px;
          }

          .automation-service {
            align-items: flex-start;
            flex-wrap: wrap;
          }

          .automation-service .automation-button {
            width: 100%;
          }
        }
      `}</style>

    </main>
  );
}
