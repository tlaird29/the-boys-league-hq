
import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  db,
} from "../../../lib/yahoo";

import {
  APPROVAL_RESPONSIBILITIES,
  evaluateApprovalNotification,
  getApprovalReviewUrl,
  getApprovalTaskKey,
  type ApprovalCategory,
  type CommissionerApprovalTask,
} from "../../../lib/commissioner-approval-schedule";

import {
  getCommissionerNotificationReadiness,
  loadCommissionerApprovalTasks,
} from "../../../lib/commissioner-approval-notifications";

import { approvalQueueState } from "../../../lib/commissioner-workflow-readiness";

export const dynamic = "force-dynamic";

export default async function ApprovalCenterPage() {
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

  const readiness =
    getCommissionerNotificationReadiness();

  let tasks: CommissionerApprovalTask[] = [];

  let queueAvailable = false;

  if (readiness.ready) {
    try {
      tasks =
        await loadCommissionerApprovalTasks(
          db()
        );

      queueAvailable = true;

    } catch {
      queueAvailable = false;
    }
  }

  const queueState = approvalQueueState(readiness.ready, queueAvailable);

  const categories = Object.keys(
    APPROVAL_RESPONSIBILITIES
  ) as ApprovalCategory[];

  return (
    <main className="shell approval-center">

      <div className="kicker">
        THE BOYS • LEAGUE ADMINISTRATION
      </div>

      <h1>COMMISSIONER APPROVAL CENTER</h1>

      <p className="muted">
        Your three routine responsibilities.
        Review the current revision, request
        changes when necessary, and approve
        publication through its designated
        workspace.
      </p>

      <section className="card approval-summary">

        <div className="kicker">
          APPROVAL QUEUE
        </div>

        <h2>
          {queueAvailable
            ? `${tasks.length} PENDING APPROVALS`
            : queueState === "unavailable" ? "QUEUE UNAVAILABLE" : "PREPRODUCTION MODE"}
        </h2>

        <p className="muted">
          {queueAvailable
            ? tasks.length
              ? "The following verified revisions require your attention."
              : "No verified approvals are currently pending."
            : queueState === "unavailable"
              ? "The approval queue could not be read. Review automation and connectivity; pending approvals have not been ruled out."
              : "The live approval queue is not activated. This page displays your planned responsibilities without claiming that live approvals are available."}
        </p>

        {!readiness.ready && (
          <details>
            <summary>
              View activation requirements
            </summary>

            <ul>
              {readiness.blockers.map(
                blocker => (
                  <li key={blocker}>
                    {blocker}
                  </li>
                )
              )}
            </ul>
          </details>
        )}

      </section>

      <div className="approval-grid">

        {categories.map(category => {
          const responsibility =
            APPROVAL_RESPONSIBILITIES[category];

          const pending = tasks.filter(
            task => task.category === category
          );

          return (
            <section
              className="card approval-card"
              key={category}
            >

              <div className="kicker">
                {responsibility.frequency}
              </div>

              <h2>{responsibility.title}</h2>

              <p className="muted">
                {responsibility.description}
              </p>

              <dl>
                <dt>Initial notification</dt>
                <dd>
                  {responsibility.initialNotification}
                </dd>

                <dt>Reminder</dt>
                <dd>
                  {responsibility.reminder}
                </dd>

                <dt>Approval status</dt>
                <dd>
                  {!queueAvailable
                    ? queueState === "unavailable" ? "Queue unavailable" : "Awaiting activation"
                    : pending.length
                      ? `${pending.length} pending`
                      : "No pending approvals"}
                </dd>
              </dl>

              {pending.map(task => {
                const notification =
                  evaluateApprovalNotification(task);

                return (
                  <article
                    className="approval-task"
                    key={getApprovalTaskKey(task)}
                  >

                    <strong>
                      {task.season}
                      {task.week !== null
                        ? ` • Week ${task.week}`
                        : " Season"}
                    </strong>

                    <p className="muted">
                      {notification.due
                        ? "Notification due"
                        : notification.reason}
                    </p>

                    <Link
                      href={getApprovalReviewUrl(task)}
                      className="button"
                      prefetch={false}
                    >
                      REVIEW CURRENT REVISION
                    </Link>

                  </article>
                );
              })}

              <Link
                href={responsibility.href}
                className="button"
                prefetch={false}
              >
                OPEN REVIEW WORKSPACE
              </Link>

            </section>
          );
        })}

      </div>

      <section className="card approval-summary">

        <h2>AUTOMATIC RESPONSIBILITIES</h2>

        <p className="muted">
          Once production is activated, the
          website will handle data retrieval,
          statistical calculations, weekly
          awards, record updates, player
          valuations, archive preparation
          and annual rollover.
        </p>

        <p className="muted">
          Routine approval notifications are
          intended only for newsletters,
          annual awards and finished season
          recap videos. System failures are
          handled separately.
        </p>

        <p className="muted">
          All scheduling decisions use
          Mountain Time (America/Boise).
          Actual delivery times depend on
          scheduler execution and provider
          availability. Thursday newsletter reminders remain planned,
          not a verified scheduled execution path.
        </p>

      </section>

      <nav className="approval-navigation">

        <Link
          href="/commissioner"
          className="button"
        >
          COMMISSIONER HQ
        </Link>

        <Link
          href="/commissioner/system"
          className="button"
        >
          SYSTEM STATUS
        </Link>

        <Link
          href="/commissioner/test-email"
          className="button"
        >
          EMAIL DELIVERY TEST
        </Link>

      </nav>

      <style>{`
        .approval-center {
          min-width: 0;
        }

        .approval-summary {
          margin: 24px 0;
          padding: 24px;
        }

        .approval-grid {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 16px;
        }

        .approval-card {
          display: flex;
          flex-direction: column;
          min-width: 0;
          padding: 20px;
        }

        .approval-card h2 {
          margin: 14px 0;
        }

        .approval-card dl {
          margin: 16px 0 24px;
          flex: 1;
        }

        .approval-card dt {
          margin-top: 16px;
          font-weight: 800;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .approval-card dd {
          margin: 6px 0;
          line-height: 1.5;
        }

        .approval-task {
          border-top: 1px solid #315747;
          padding: 16px 0;
        }

        .approval-navigation {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: 24px 0;
        }

        .approval-card .button,
        .approval-navigation .button {
          box-sizing: border-box;
          white-space: normal;
          overflow-wrap: anywhere;
          text-align: center;
        }

        @media (max-width: 950px) {
          .approval-grid {
            grid-template-columns:
              minmax(0, 1fr);
          }
        }
      `}</style>

    </main>
  );
}
