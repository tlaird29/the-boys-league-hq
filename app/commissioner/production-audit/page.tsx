import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  getFinalProductionAudit,
} from "../../../lib/final-production-audit";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export default async function ProductionAuditPage() {
  const user =
    await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <div className="kicker">
          THE BOYS • PRODUCTION AUDIT
        </div>

        <h1>
          COMMISSIONER SIGN IN REQUIRED
        </h1>

        <Link
          href="/login"
          className="button"
        >
          Commissioner Sign In
        </Link>
      </main>
    );
  }

  const audit =
    getFinalProductionAudit();

  return (
    <main className="shell production-audit">

      <div className="kicker">
        THE BOYS • RELEASE MANAGEMENT
      </div>

      <h1>PRODUCTION READINESS AUDIT</h1>

      <p className="muted">
        Final preproduction review and
        live activation requirements.
      </p>

      <section className="audit-banner">

        <div className="audit-label">
          CURRENT RELEASE STATUS
        </div>

        <h2>
          {audit.allRestrictionsIntact
            ? "LIVE ACTIVATION BLOCKED"
            : "POLICY REVIEW REQUIRED"}
        </h2>

        <p>
          Infrastructure development and
          live production readiness are
          evaluated separately.
        </p>

        <p>
          No activation controls are available
          on this page. Requirements must be
          verified through authorized
          production testing.
        </p>

      </section>

      <div className="audit-metrics">

        <article className="audit-card">
          <div className="audit-label">
            ACTIVATION REQUIREMENTS
          </div>

          <strong>
            {audit.totalRequirements}
          </strong>

          <p>
            Master launch checklist.
          </p>
        </article>

        <article className="audit-card">
          <div className="audit-label">
            VERIFIED LIVE REQUIREMENTS
          </div>

          <strong>
            {audit.verifiedRequirements}
          </strong>

          <p>
            Production evidence recorded.
          </p>
        </article>

        <article className="audit-card">
          <div className="audit-label">
            PENDING VERIFICATION
          </div>

          <strong>
            {audit.pendingRequirements}
          </strong>

          <p>
            Requirements awaiting evidence.
          </p>
        </article>

        <article className="audit-card">
          <div className="audit-label">
            AUDIT SPENDING
          </div>

          <strong>
            $
            {(
              audit.auditOperations
                .amountSpentCents / 100
            ).toFixed(2)}
          </strong>

          <p>
            External spending by this audit.
          </p>
        </article>

      </div>

      <section className="audit-section">

        <h2>PRODUCTION SAFEGUARDS</h2>

        <div className="audit-list">

          {Object.entries(
            audit.restrictions
          ).map(([name, intact]) => (
            <div
              className="audit-restriction"
              key={name}
            >
              <span>
                {name
                  .replace(
                    /([A-Z])/g,
                    " $1"
                  )
                  .replace(
                    /^./,
                    value =>
                      value.toUpperCase()
                  )}
              </span>

              <strong
                className={
                  intact
                    ? "audit-intact"
                    : "audit-pending"
                }
              >
                {intact
                  ? "ENFORCED"
                  : "REVIEW"}
              </strong>
            </div>
          ))}

        </div>

      </section>

      <section className="audit-section">

        <h2>ACTIVATION CHECKLIST</h2>

        <p className="muted">
          Expand each category to review
          the outstanding implementation
          and verification requirements.
        </p>

        {audit.groups.map(group => (
          <details
            key={group.id}
            className="audit-group"
          >
            <summary>
              <span>
                {group.title}
              </span>

              <span className="audit-count">
                {group.verifiedRequirements}
                /
                {group.totalRequirements}
              </span>
            </summary>

            <div className="audit-list">

              {group.requirements.map(
                requirement => (
                  <article
                    className="audit-requirement"
                    key={requirement.id}
                  >
                    <div className="audit-pending">
                      PENDING VERIFICATION
                    </div>

                    <h3>
                      {requirement.title}
                    </h3>

                    <p>
                      {requirement.description}
                    </p>
                  </article>
                )
              )}

            </div>
          </details>
        ))}

      </section>

      <section className="audit-section">

        <h2>SUBSYSTEM WORKSPACES</h2>

        <div className="audit-links">

          <Link
            href="/commissioner/system"
            className="button"
          >
            SYSTEM CONTROL CENTER
          </Link>

          <Link
            href="/commissioner/yahoo-status"
            className="button"
          >
            YAHOO CONNECTION
          </Link>

          <Link
            href="/commissioner/newsletters"
            className="button"
          >
            NEWSLETTER EDITOR
          </Link>

          <Link
            href="/commissioner/documentaries"
            className="button"
          >
            DOCUMENTARY HQ
          </Link>

          <Link
            href="/trade-hub/sandbox"
            className="button"
          >
            TRADE SANDBOX
          </Link>

          <Link
            href="/commissioner/ai-costs"
            className="button"
          >
            AI COST MONITORING
          </Link>

          <Link
            href="/api/commissioner/production-audit"
            prefetch={false}
            className="button"
          >
            VIEW AUDIT JSON
          </Link>

          <Link
            href="/commissioner"
            className="button"
          >
            COMMISSIONER HQ
          </Link>

        </div>

      </section>

      <section className="audit-banner">

        <h2>AUDIT LIMITATIONS</h2>

        <p>
          This report evaluates application
          policies and outstanding requirements.
          It does not independently inspect
          live provider accounts, production
          credentials, actual billing,
          production database permissions
          or live scheduled executions.
        </p>

        <p>
          Production evidence must be
          collected and reviewed before
          activation. Persistent evidence
          tracking is not yet implemented.
        </p>

      </section>

      <style>{`
        .production-audit {
          min-width: 0;
        }

        .audit-banner {
          margin: 24px 0;
          padding: 22px;
          border: 1px solid #315747;
          border-radius: 10px;
          background: #10271e;
          color: #edf7f1;
        }

        .audit-banner h2 {
          color: #e9c875;
          overflow-wrap: anywhere;
        }

        .audit-banner p {
          color: #b9ccc1;
          line-height: 1.6;
        }

        .audit-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1px;
          color: #48d6a8;
          overflow-wrap: anywhere;
        }

        .audit-metrics {
          display: grid;
          grid-template-columns:
            repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin: 24px 0;
        }

        .audit-card {
          min-width: 0;
          padding: 18px;
          background: #10271e;
          border: 1px solid #315747;
          border-radius: 10px;
          color: #edf7f1;
        }

        .audit-card > strong {
          display: block;
          font-size: 32px;
          margin-top: 14px;
        }

        .audit-card p {
          color: #b9ccc1;
          font-size: 13px;
          line-height: 1.5;
        }

        .audit-section {
          margin-top: 36px;
        }

        .audit-list {
          overflow: hidden;
          border: 1px solid #315747;
          border-radius: 8px;
          margin: 18px 0;
        }

        .audit-restriction {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px;
          background: #10271e;
          color: #edf7f1;
          border-bottom: 1px solid #315747;
        }

        .audit-restriction:last-child {
          border-bottom: 0;
        }

        .audit-restriction span {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .audit-intact {
          color: #48d6a8;
          font-size: 11px;
        }

        .audit-pending {
          color: #e9c875;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .audit-group {
          margin: 12px 0;
          padding: 16px;
          border: 1px solid #315747;
          border-radius: 8px;
          background: #14251f;
          color: #edf7f1;
        }

        .audit-group summary {
          cursor: pointer;
          font-size: 14px;
          font-weight: 800;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .audit-count {
          float: right;
          margin-left: 10px;
          color: #e9c875;
        }

        .audit-requirement {
          padding: 18px;
          background: #10271e;
          border-bottom: 1px solid #315747;
        }

        .audit-requirement:last-child {
          border-bottom: 0;
        }

        .audit-requirement h3 {
          margin: 8px 0;
        }

        .audit-requirement p {
          color: #b9ccc1;
          line-height: 1.6;
          margin-bottom: 0;
        }

        .audit-links {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: 20px 0;
        }

        .production-audit .button {
          box-sizing: border-box;
          max-width: 100%;
          white-space: normal;
          text-align: center;
          overflow-wrap: anywhere;
        }

        @media (max-width: 1000px) {
          .audit-metrics {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .audit-banner,
          .audit-card,
          .audit-group {
            padding: 14px;
          }

          .audit-card > strong {
            font-size: 26px;
          }

          .audit-restriction {
            font-size: 13px;
            padding: 12px;
          }

          .audit-links > * {
            width: 100%;
          }
        }
      `}</style>

    </main>
  );
}