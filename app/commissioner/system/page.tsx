import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  getDocumentaryCoordinatorStatus,
} from "../../../lib/documentary-coordinator";

import {
  assessBltiProductionReadiness,
} from "../../../lib/blti-production-readiness";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

export default async function SystemControlPage() {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <div className="kicker">
          THE BOYS • SYSTEM MANAGEMENT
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

  const documentaries =
    getDocumentaryCoordinatorStatus();

  const tradeHub =
    assessBltiProductionReadiness();

  const integrations = [
    {
      title: "Yahoo Historical Integration",
      status: "AUTHORIZATION REQUIRED",
      description:
        "Live historical imports require authorized access, verified coverage and reconciliation.",
      href: "/commissioner/yahoo-status",
    },
    {
      title: "Weekly Newspaper",
      status: "EDITORIAL WORKSPACE",
      description:
        "Manage newsletter drafts and approvals through the existing editor.",
      href: "/commissioner/newsletters",
    },
    {
      title: "Historical Archives",
      status: "PREPRODUCTION",
      description:
        "Historical collections remain subject to verified data and publication requirements.",
      href: "/seasons",
    },
    {
      title: "Documentary Production",
      status: "LIVE EXECUTION DISABLED",
      description:
        "Fictional previews are available. Actual media execution and publication require activation.",
      href: "/commissioner/documentaries",
    },
    {
      title: "Trade Intelligence",
      status: "OFFICIAL RULINGS DISABLED",
      description:
        "Experimental valuation and sandbox tools are available without official production rulings.",
      href: "/trade-hub/sandbox",
    },
    {
      title: "Postseason Processing",
      status: "READINESS COORDINATION",
      description:
        "Season finale processing is protected by historical evidence and production safeguards.",
      href: "/commissioner/season-finales",
    },
  ];

  const verifiedInfrastructure =
    Object.values(
      documentaries.infrastructure
    ).filter(value => value === true).length;

  const infrastructureCount =
    Object.keys(
      documentaries.infrastructure
    ).length;

  return (
    <main className="shell system-control">

      <div className="kicker">
        THE BOYS • SYSTEM MANAGEMENT
      </div>

      <h1>SYSTEM CONTROL CENTER</h1>

      <p className="muted">
        Centralized reporting for league
        infrastructure, production safeguards
        and activation requirements.
      </p>

      <section className="system-notice">
        <strong>READ-ONLY CONTROL CENTER</strong>

        <p>
          Viewing this page does not initiate
          Yahoo imports, AI generation, video
          rendering, email delivery, database
          writes or publication.
        </p>

        <p>
          These reports describe application
          policies and available readiness
          evidence. They are not live provider
          health checks.
        </p>
      </section>

      <div className="system-metrics">

        <article className="system-card">
          <div className="system-label">
            DOCUMENTARY INFRASTRUCTURE
          </div>

          <div className="system-number">
            {verifiedInfrastructure}/
            {infrastructureCount}
          </div>

          <p>
            Implemented infrastructure
            indicators.
          </p>
        </article>

        <article className="system-card">
          <div className="system-label">
            TRADE ACTIVATION EVIDENCE
          </div>

          <div className="system-number">
            {tradeHub.verifiedRequirementCount}/
            {tradeHub.totalRequirements}
          </div>

          <p>
            Verified production readiness
            requirements.
          </p>
        </article>

        <article className="system-card">
          <div className="system-label">
            ARCHIVE SEASON
          </div>

          <div className="system-number">
            {documentaries.currentSeason}
          </div>

          <p>
            Current season under the existing
            archive calendar.
          </p>
        </article>

        <article className="system-card">
          <div className="system-label">
            DOCUMENTARY AUTOMATIC BUDGET
          </div>

          <div className="system-number">
            $
            {(
              documentaries.executionPolicy
                .authorizedBudgetCents / 100
            ).toFixed(2)}
          </div>

          <p>
            Authorized automatic media
            production spending.
          </p>
        </article>

      </div>

      <h2>INTEGRATION STATUS</h2>

      <div className="system-grid">
        {integrations.map(item => (
          <article
            className="system-card"
            key={item.href}
          >
            <div className="system-status">
              {item.status}
            </div>

            <h3>{item.title}</h3>

            <p>{item.description}</p>

            <Link
              href={item.href}
              className="button"
              prefetch={false}
            >
              OPEN WORKSPACE
            </Link>
          </article>
        ))}
      </div>

      <section className="system-section">

        <h2>DOCUMENTARY ACTIVATION</h2>

        <p className="muted">
          Requirements that remain outstanding
          before live production.
        </p>

        <div className="system-requirements">
          {documentaries.activationRequirements.map(
            requirement => (
              <div
                key={requirement}
                className="system-requirement"
              >
                <span>{requirement}</span>
                <strong>PENDING</strong>
              </div>
            )
          )}
        </div>

        <Link
          href="/api/documentaries/readiness"
          prefetch={false}
          className="button"
        >
          VIEW DOCUMENTARY READINESS JSON
        </Link>

      </section>

      <section className="system-section">

        <h2>TRADE HUB ACTIVATION</h2>

        <div className="system-requirements">
          {tradeHub.requirements.map(
            requirement => (
              <div
                key={requirement.key}
                className="system-requirement"
              >
                <span>{requirement.label}</span>

                <strong
                  className={
                    requirement.verified
                      ? "system-verified"
                      : ""
                  }
                >
                  {requirement.verified
                    ? "VERIFIED"
                    : "PENDING"}
                </strong>
              </div>
            )
          )}
        </div>

        <Link
          href="/api/trade-hub/blti/readiness"
          prefetch={false}
          className="button"
        >
          VIEW TRADE READINESS JSON
        </Link>

      </section>

      <section className="system-section">

        <h2>DOCUMENTARY SEASON QUEUE</h2>

        <p className="muted">
          Readiness-only season queue.
          No production jobs are started here.
        </p>

        <div className="system-grid">
          {documentaries.queue.map(item => (
            <article
              className="system-card"
              key={item.season}
            >
              <div className="system-label">
                SEASON {item.season}
              </div>

              <h3>
                {item.production.status
                  .replace(/-/g, " ")
                  .toUpperCase()}
              </h3>

              <p>{item.nextAction}</p>

              <Link
                href={`/seasons/${item.season}`}
                className="button"
              >
                SEASON ARCHIVE
              </Link>
            </article>
          ))}
        </div>

      </section>

      <div className="system-actions">
        <Link
          href="/commissioner"
          className="button"
        >
          COMMISSIONER HQ
        </Link>

        <Link
          href="/"
          className="button"
        >
          DASHBOARD
        </Link>
      </div>

      <style>{`
        .system-control {
          min-width: 0;
        }

        .system-notice {
          margin: 24px 0;
          padding: 20px;
          border: 1px solid #315747;
          border-radius: 10px;
          background: #10271e;
          color: #edf7f1;
          line-height: 1.6;
        }

        .system-notice strong {
          color: #48d6a8;
        }

        .system-metrics,
        .system-grid {
          display: grid;
          gap: 14px;
          margin: 20px 0 32px;
        }

        .system-metrics {
          grid-template-columns:
            repeat(4, minmax(0, 1fr));
        }

        .system-grid {
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
        }

        .system-card {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          min-width: 0;
          padding: 20px;
          background: #10271e;
          border: 1px solid #315747;
          border-radius: 10px;
          color: #edf7f1;
        }

        .system-card h3 {
          margin: 12px 0 8px;
          overflow-wrap: anywhere;
        }

        .system-card p {
          flex: 1;
          color: #b9ccc1;
          line-height: 1.6;
          font-size: 14px;
        }

        .system-label {
          color: #48d6a8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1px;
          overflow-wrap: anywhere;
        }

        .system-number {
          margin-top: 14px;
          font-size: 34px;
          font-weight: 900;
          color: #edf7f1;
        }

        .system-status {
          color: #e9c875;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .system-section {
          margin-top: 38px;
        }

        .system-requirements {
          border: 1px solid #315747;
          border-radius: 10px;
          margin: 20px 0;
          overflow: hidden;
        }

        .system-requirement {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          padding: 15px;
          border-bottom: 1px solid #315747;
          background: #10271e;
          color: #edf7f1;
        }

        .system-requirement:last-child {
          border-bottom: 0;
        }

        .system-requirement span {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .system-requirement strong {
          flex-shrink: 0;
          font-size: 11px;
          color: #e9c875;
        }

        .system-requirement .system-verified {
          color: #48d6a8;
        }

        .system-control .button {
          box-sizing: border-box;
          max-width: 100%;
          white-space: normal;
          overflow-wrap: anywhere;
          text-align: center;
        }

        .system-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin: 30px 0;
        }

        @media (max-width: 1000px) {
          .system-grid,
          .system-metrics {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .system-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .system-card {
            padding: 14px;
          }

          .system-number {
            font-size: 26px;
          }

          .system-requirement {
            font-size: 13px;
            padding: 12px;
          }

          .system-actions > * {
            width: 100%;
          }
        }
      `}</style>

    </main>
  );
}