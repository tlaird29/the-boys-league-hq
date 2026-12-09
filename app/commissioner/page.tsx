
import Link from "next/link";

import {
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  Clapperboard,
  Newspaper,
  Trophy,
  Power,
  Wrench,
  Link2,
  Activity,
  ShieldCheck,
  Settings,
} from "lucide-react";

import SignOutButton from "../sign-out-button";

import {
  commissioner,
} from "../../lib/server-auth";

import {
  COMMISSIONER_RESPONSIBILITIES,
  COMMISSIONER_MANAGEMENT,
  COMMISSIONER_SYSTEM_OVERVIEW,
  getAdvancedCommissionerSections,
} from "../../lib/commissioner-dashboard";

import {
  getFinalProductionAudit,
} from "../../lib/final-production-audit";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

const responsibilityIcons = [
  Newspaper,
  Trophy,
  Clapperboard,
];

const managementIcons = [
  Power,
  Wrench,
  Link2,
  Activity,
];

export default async function CommissionerPage() {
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

  const audit = getFinalProductionAudit();

  const advanced =
    getAdvancedCommissionerSections();

  return (
    <main className="shell commissioner-hq">

      <header className="hq-header">

        <div>
          <div className="kicker">
            THE BOYS • LEAGUE ADMINISTRATION
          </div>

          <h1>COMMISSIONER HQ</h1>

          <p className="muted">
            League management, approvals and system health.
          </p>
        </div>

        <SignOutButton />

      </header>

      <section className="hq-overview">

        <div className="hq-overview-header">

          <div className="hq-heading-icon">
            <ShieldCheck size={24} />
          </div>

          <div className="hq-overview-title">
            <h2>SYSTEM OVERVIEW</h2>

            <span className="hq-subtle">
              Production readiness
            </span>
          </div>

          <span className="hq-status">
            {audit.allRestrictionsIntact
              ? "PREPRODUCTION MODE"
              : "POLICY REVIEW REQUIRED"}
          </span>

        </div>

        <div className="hq-notice">

          <div>
            <strong>
              {audit.pendingRequirements}
              {" "}activation requirements pending
            </strong>

            <p>
              Live automation requires verified
              authorization and production testing.
            </p>
          </div>

          <Link
            href="/commissioner/production-audit"
            className="hq-text-link"
            prefetch={false}
          >
            View requirements
            <ArrowRight size={15} />
          </Link>

        </div>

        <div className="hq-system-list">

          {COMMISSIONER_SYSTEM_OVERVIEW.map(
            item => (
              <Link
                key={item.title}
                href={item.href}
                prefetch={false}
                className="hq-system-row"
              >
                <div>
                  <strong>{item.title}</strong>

                  <span className="hq-subtle">
                    {item.description}
                  </span>
                </div>

                <span className="hq-system-action">
                  View status
                  <ArrowRight size={14} />
                </span>
              </Link>
            )
          )}

        </div>

        <p className="hq-footnote">
          Readiness information is not a live
          provider health check.
        </p>

      </section>

      <section className="hq-section">

        <div className="hq-section-header">

          <div>
            <h2>YOUR RESPONSIBILITIES</h2>

            <p className="muted">
              Three routine approvals after activation.
            </p>
          </div>

          <Link
            href="/commissioner/approvals"
            className="hq-text-link"
            prefetch={false}
          >
            <ClipboardCheck size={17} />
            Approval Center
          </Link>

        </div>

        <div className="hq-responsibilities">

          {COMMISSIONER_RESPONSIBILITIES.map(
            (item, index) => {
              const Icon =
                responsibilityIcons[index];

              return (
                <article
                  className="hq-responsibility"
                  key={item.href}
                >

                  <div className="hq-heading-icon">
                    <Icon size={25} />
                  </div>

                  <div className="hq-task-description">

                    <div className="hq-task-title">
                      <h3>{item.title}</h3>

                      <span className="hq-task-number">
                        {item.number}
                      </span>
                    </div>

                    <span className="hq-schedule">
                      {item.schedule}
                    </span>

                    <p>{item.description}</p>

                  </div>

                  <Link
                    href={item.href}
                    prefetch={false}
                    className="hq-action-button"
                  >
                    {item.action}
                    <ArrowRight size={15} />
                  </Link>

                </article>
              );
            }
          )}

        </div>

      </section>

      <section className="hq-section">

        <div className="hq-section-header">
          <div>
            <h2>SYSTEM MANAGEMENT</h2>

            <p className="muted">
              Setup, maintenance and troubleshooting.
            </p>
          </div>
        </div>

        <div className="hq-management-grid">

          {COMMISSIONER_MANAGEMENT.map(
            (item, index) => {
              const Icon =
                managementIcons[index];

              return (
                <Link
                  href={item.href}
                  key={item.href}
                  prefetch={false}
                  className="hq-management-card"
                >

                  <div className="hq-management-heading">
                    <Icon size={22} />
                    <ArrowRight size={17} />
                  </div>

                  <h3>{item.title}</h3>

                  <p>{item.description}</p>

                  <span className="hq-management-action">
                    {item.action}
                  </span>

                </Link>
              );
            }
          )}

        </div>

      </section>

      <details className="hq-advanced">

        <summary>

          <Settings size={20} />

          <div>
            <strong>
              ADVANCED TOOLS & DIAGNOSTICS
            </strong>

            <span className="hq-subtle">
              Development tools and detailed inspection
            </span>
          </div>

          <ChevronDown
            size={18}
            className="hq-chevron"
          />

        </summary>

        <div className="hq-advanced-content">

          <p className="hq-footnote">
            These tools are retained for testing,
            troubleshooting and specialized inspection.
            They are not routine commissioner duties.
          </p>

          {advanced.map(section => (
            <details
              className="hq-advanced-group"
              key={section.title}
            >

              <summary>
                {section.title}
                <ChevronDown
                  size={15}
                  className="hq-chevron"
                />
              </summary>

              <div className="hq-advanced-links">

                {section.links.map(tool => (
                  <Link
                    href={tool.href}
                    key={tool.href}
                    prefetch={false}
                    className="hq-advanced-link"
                  >

                    <div>
                      <strong>{tool.label}</strong>
                      <span>{tool.description}</span>
                    </div>

                    <ArrowRight size={15} />

                  </Link>
                ))}

              </div>

            </details>
          ))}

        </div>

      </details>

      <footer className="hq-footer">

        <Link
          href="/"
          className="hq-text-link"
        >
          Return to League Dashboard
        </Link>

        <span className="hq-subtle">
          All schedules use Mountain Time.
        </span>

      </footer>

      <style>{`
        .commissioner-hq {
          min-width: 0;
          max-width: 1100px;
          margin-inline: auto;
        }

        .hq-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 28px;
        }

        .hq-header h1 {
          margin: 10px 0;
        }

        .hq-header p {
          margin: 0;
        }

        .hq-overview,
        .hq-responsibility,
        .hq-management-card,
        .hq-advanced {
          background: #10271e;
          border: 1px solid #315747;
          border-radius: 10px;
          color: #edf7f1;
          box-sizing: border-box;
        }

        .hq-overview {
          padding: 24px;
        }

        .hq-overview-header {
          display: flex;
          align-items: center;
          gap: 14px;
          flex-wrap: wrap;
        }

        .hq-heading-icon {
          display: grid;
          place-items: center;
          width: 46px;
          height: 46px;
          flex-shrink: 0;
          background: #1d3b2e;
          color: #65d1a6;
          border-radius: 9px;
        }

        .hq-overview-title {
          flex: 1;
        }

        .hq-overview-title h2 {
          margin: 0 0 4px;
          font-size: 17px;
          color: #edf7f1;
        }

        .hq-status {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .7px;
          padding: 7px 10px;
          border-radius: 5px;
          background: #42391f;
          color: #f4d58a;
        }

        .hq-subtle {
          display: block;
          color: #a7bcb0;
          font-size: 12px;
          line-height: 1.5;
        }

        .hq-notice {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin: 20px 0 8px;
          padding: 15px;
          background: #1a3026;
          border-left: 3px solid #c6a459;
          border-radius: 5px;
        }

        .hq-notice strong {
          font-size: 14px;
          color: #f4d58a;
        }

        .hq-notice p {
          margin: 5px 0 0;
          color: #b7c9be;
          font-size: 12px;
          line-height: 1.5;
        }

        .hq-system-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 13px 2px;
          border-bottom: 1px solid #294639;
          text-decoration: none;
          color: #edf7f1;
        }

        .hq-system-row strong {
          font-size: 14px;
        }

        .hq-system-action {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-shrink: 0;
          font-size: 12px;
          color: #65d1a6;
        }

        .hq-system-row:hover,
        .hq-advanced-link:hover {
          background: #1b362a;
        }

        .hq-footnote {
          font-size: 11px;
          color: #a7bcb0;
          line-height: 1.6;
          margin: 12px 0 0;
        }

        .hq-section {
          margin-top: 34px;
        }

        .hq-section-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 14px;
        }

        .hq-section-header h2 {
          margin: 0 0 5px;
          font-size: 19px;
        }

        .hq-section-header p {
          margin: 0;
          font-size: 13px;
        }

        .hq-text-link {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: #65d1a6;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
        }

        .hq-text-link:hover {
          text-decoration: underline;
        }

        .hq-responsibilities {
          display: grid;
          gap: 10px;
        }

        .hq-responsibility {
          display: flex;
          align-items: center;
          gap: 18px;
          padding: 18px;
        }

        .hq-task-description {
          flex: 1;
          min-width: 0;
        }

        .hq-task-title {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .hq-task-title h3 {
          margin: 0;
          font-size: 16px;
          color: #edf7f1;
        }

        .hq-task-number {
          font-size: 10px;
          color: #7fa18e;
        }

        .hq-schedule {
          display: block;
          margin-top: 4px;
          color: #65d1a6;
          font-size: 12px;
        }

        .hq-task-description p {
          color: #b7c9be;
          font-size: 12px;
          line-height: 1.5;
          margin: 7px 0 0;
        }

        .hq-action-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 11px 14px;
          border: 1px solid #65d1a6;
          border-radius: 6px;
          color: #65d1a6;
          font-size: 12px;
          font-weight: 700;
          text-decoration: none;
          white-space: nowrap;
        }

        .hq-action-button:hover {
          background: #65d1a6;
          color: #10271e;
        }

        .hq-management-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .hq-management-card {
          display: flex;
          flex-direction: column;
          padding: 20px;
          text-decoration: none;
          min-width: 0;
        }

        .hq-management-card:hover {
          border-color: #65d1a6;
          background: #19382a;
        }

        .hq-management-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: #65d1a6;
        }

        .hq-management-card h3 {
          margin: 15px 0 5px;
          font-size: 16px;
          color: #edf7f1;
        }

        .hq-management-card p {
          flex: 1;
          color: #b7c9be;
          font-size: 12px;
          line-height: 1.6;
          margin: 0 0 15px;
        }

        .hq-management-action {
          color: #65d1a6;
          font-size: 12px;
          font-weight: 700;
        }

        .hq-advanced {
          margin-top: 34px;
        }

        .hq-advanced summary {
          display: flex;
          align-items: center;
          gap: 12px;
          cursor: pointer;
          list-style: none;
        }

        .hq-advanced summary::-webkit-details-marker {
          display: none;
        }

        .hq-advanced > summary {
          padding: 20px;
        }

        .hq-advanced > summary > div {
          flex: 1;
        }

        .hq-advanced summary strong {
          font-size: 13px;
        }

        .hq-chevron {
          margin-left: auto;
          flex-shrink: 0;
          color: #65d1a6;
          transition: transform .15s ease;
        }

        details[open] > summary > .hq-chevron {
          transform: rotate(180deg);
        }

        .hq-advanced-content {
          padding: 0 20px 20px;
        }

        .hq-advanced-group {
          margin-top: 12px;
          border: 1px solid #315747;
          border-radius: 6px;
        }

        .hq-advanced-group > summary {
          padding: 13px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .6px;
        }

        .hq-advanced-links {
          padding: 0 12px 8px;
        }

        .hq-advanced-link {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 5px;
          border-top: 1px solid #294639;
          color: #edf7f1;
          text-decoration: none;
        }

        .hq-advanced-link strong {
          display: block;
          font-size: 13px;
        }

        .hq-advanced-link span {
          display: block;
          color: #a7bcb0;
          font-size: 11px;
          line-height: 1.5;
          margin-top: 4px;
        }

        .hq-advanced-link svg {
          color: #65d1a6;
          flex-shrink: 0;
        }

        .hq-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin: 24px 0;
        }

        .commissioner-hq a:focus-visible,
        .commissioner-hq summary:focus-visible {
          outline: 2px solid #65d1a6;
          outline-offset: 4px;
        }

        @media (max-width: 650px) {
          .hq-header {
            flex-wrap: wrap;
          }

          .hq-overview {
            padding: 16px;
          }

          .hq-responsibility {
            flex-wrap: wrap;
            gap: 12px;
            padding: 15px;
          }

          .hq-task-description {
            flex-basis: calc(100% - 60px);
          }

          .hq-action-button {
            width: 100%;
            box-sizing: border-box;
          }

          .hq-management-grid {
            grid-template-columns:
              minmax(0, 1fr);
          }

          .hq-status {
            margin-left: 60px;
          }

          .hq-system-action {
            font-size: 11px;
          }
        }
      `}</style>

    </main>
  );
}
