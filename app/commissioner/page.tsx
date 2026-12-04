import Link from "next/link";

import SignOutButton from "../sign-out-button";

import {
  commissioner,
} from "../../lib/server-auth";

import {
  COMMISSIONER_SECTIONS,
} from "../../lib/website-directory";

export const dynamic = "force-dynamic";

export default async function CommissionerPage() {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <div className="kicker">
          THE BOYS • COMMISSIONER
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

  const sections = COMMISSIONER_SECTIONS.map(
    section =>
      section.title === "YAHOO INTEGRATION"
        ? {
            ...section,
            links: section.links.some(
              tool =>
                tool.href ===
                "/commissioner/career-statistics"
            )
              ? section.links
              : [
                  ...section.links,
                  {
                    label: "Career Statistics",
                    href: "/commissioner/career-statistics",
                    description:
                      "Review fictional lifetime manager records, championships, scoring leaders, awards and head-to-head rivalries.",
                  },
                ],
          }
        : section
  );

  return (
    <main className="shell commissioner-hq">

      <div className="kicker">
        THE BOYS • LEAGUE ADMINISTRATION
      </div>

      <h1>COMMISSIONER HQ</h1>

      <p className="muted">
        Your centralized workspace for weekly
        newspapers, league intelligence,
        original productions and historical
        archives.
      </p>

      <section className="commissioner-banner">
        <div className="commissioner-eyebrow">
          PRODUCTION STATUS
        </div>

        <h2>PREPRODUCTION MODE</h2>

        <p>
          The website infrastructure is being
          verified before live historical data
          processing and automated production
          are activated.
        </p>

        <p>
          Existing authorized tools remain
          available. This dashboard does not
          activate additional integrations,
          scheduled spending or publication.
        </p>

        <Link
          href="/commissioner/system"
          className="button"
        >
          OPEN SYSTEM CONTROL CENTER
        </Link>
      </section>

      <nav
        className="commissioner-quick-nav"
        aria-label="Commissioner quick actions"
      >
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
          href="/commissioner/season-finales"
          className="button"
        >
          FINALE QUEUE
        </Link>

        <Link
          href="/commissioner/career-statistics"
          className="button"
          prefetch={false}
        >
          CAREER STATISTICS
        </Link>

        <Link
          href="/commissioner/system"
          className="button"
        >
          SYSTEM STATUS
        </Link>
      </nav>

      {sections.map(section => (
        <section
          key={section.title}
          className="commissioner-section"
        >
          <h2>{section.title}</h2>

          <p className="muted">
            {section.description}
          </p>

          <div className="commissioner-tool-grid">
            {section.links.map(tool => (
              <article
                className="card commissioner-tool"
                key={tool.href}
              >
                <h3>{tool.label}</h3>

                <p className="muted">
                  {tool.description}
                </p>

                <Link
                  href={tool.href}
                  prefetch={false}
                  className="button"
                >
                  OPEN {tool.label.toUpperCase()}
                </Link>
              </article>
            ))}
          </div>
        </section>
      ))}

      <div className="commissioner-quick-nav">
        <Link
          href="/"
          className="button"
        >
          BACK TO DASHBOARD
        </Link>

        <SignOutButton />
      </div>

      <style>{`
        .commissioner-hq {
          min-width: 0;
        }

        .commissioner-banner {
          margin: 24px 0;
          padding: 22px;
          border: 1px solid #315747;
          border-radius: 10px;
          background: #10271e;
        }

        .commissioner-eyebrow {
          color: #48d6a8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .commissioner-banner h2 {
          margin: 12px 0;
          color: #edf7f1;
        }

        .commissioner-banner p {
          color: #c4d5cc;
          line-height: 1.6;
        }

        .commissioner-quick-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: 24px 0;
        }

        .commissioner-section {
          margin-top: 36px;
        }

        .commissioner-section > h2 {
          padding-bottom: 12px;
          border-bottom: 1px solid #315747;
        }

        .commissioner-tool-grid {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-top: 18px;
        }

        .commissioner-tool {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          min-width: 0;
          padding: 20px;
        }

        .commissioner-tool h3 {
          margin: 0 0 10px;
          overflow-wrap: anywhere;
        }

        .commissioner-tool p {
          flex: 1;
          line-height: 1.6;
        }

        .commissioner-tool .button,
        .commissioner-quick-nav .button,
        .commissioner-banner .button {
          box-sizing: border-box;
          max-width: 100%;
          white-space: normal;
          overflow-wrap: anywhere;
          text-align: center;
        }

        @media (max-width: 1000px) {
          .commissioner-tool-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .commissioner-tool-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .commissioner-banner {
            padding: 16px;
          }

          .commissioner-quick-nav > * {
            width: 100%;
          }

          .commissioner-tool .button {
            width: 100%;
          }
        }
      `}</style>

    </main>
  );
}