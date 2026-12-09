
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

import {
  getFinalProductionAudit,
} from "../../../lib/final-production-audit";

import {
  TROUBLESHOOTING_ISSUES,
  ACTIVATION_GUIDES,
} from "../../../lib/commissioner-support";

import styles from "../support.module.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = {
  searchParams: Promise<{
    q?: string | string[];
    category?: string | string[];
  }>;
};

export default async function SystemControlPage({
  searchParams,
}: PageProps) {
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

  const params = await searchParams;

  const query =
    typeof params.q === "string"
      ? params.q.trim().slice(0, 150)
      : "";

  const category =
    typeof params.category === "string" &&
    Object.hasOwn(
      ACTIVATION_GUIDES,
      params.category
    )
      ? params.category
      : "";

  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const issues = TROUBLESHOOTING_ISSUES.filter(
    issue => {
      if (
        category &&
        issue.category !== category
      ) {
        return false;
      }

      const searchable = [
        issue.title,
        issue.category,
        ...issue.possibleCauses,
        ...issue.steps,
        issue.verification,
        issue.escalation,
      ].join(" ").toLowerCase();

      return terms.every(
        term => searchable.includes(term)
      );
    }
  );

  const audit = getFinalProductionAudit();

  const documentaries =
    getDocumentaryCoordinatorStatus();

  const tradeHub =
    assessBltiProductionReadiness();

  const infrastructureCount =
    Object.keys(
      documentaries.infrastructure
    ).length;

  const verifiedInfrastructure =
    Object.values(
      documentaries.infrastructure
    ).filter(
      value => value === true
    ).length;

  return (
    <main className={`shell ${styles.page}`}>

      <Link
        href="/commissioner"
        className={styles.back}
      >
        ← Commissioner HQ
      </Link>

      <div className="kicker">
        THE BOYS • SYSTEM MANAGEMENT
      </div>

      <h1>TROUBLESHOOTING CENTER</h1>

      <p className="muted">
        Find the problem you are experiencing,
        review possible causes and locate
        the appropriate solution.
      </p>

      <section className={styles.panel}>

        <div className={styles.eyebrow}>
          Current operating mode
        </div>

        <h2 className={styles.warning}>
          {audit.allRestrictionsIntact
            ? "PREPRODUCTION MODE"
            : "POLICY REVIEW REQUIRED"}
        </h2>

        <p>
          {audit.pendingRequirements} production
          requirements remain pending.
          Disabled features may be expected
          during development rather than
          evidence of a new system failure.
        </p>

        <div className={styles.actions}>

          <Link
            href="/commissioner/production-audit"
            className={styles.button}
          >
            View Activation Requirements
          </Link>

          <Link
            href="/commissioner/automation"
            className={styles.button}
          >
            Scheduled Jobs & Costs
          </Link>

        </div>

      </section>

      <section className={styles.section}>

        <h2>WHAT ISN'T WORKING?</h2>

        <form
          action="/commissioner/system"
          method="get"
        >

          <label
            htmlFor="support-search"
            className={styles.eyebrow}
          >
            Search troubleshooting topics
          </label>

          <input
            id="support-search"
            name="q"
            type="search"
            maxLength={150}
            defaultValue={query}
            placeholder="Search Yahoo, email, records, trade values..."
            className={styles.search}
          />

          {category && (
            <input
              type="hidden"
              name="category"
              value={category}
            />
          )}

          <div className={styles.actions}>

            <button
              type="submit"
              className={styles.button}
            >
              Search
            </button>

            {(query || category) && (
              <Link
                href="/commissioner/system"
                className={styles.button}
              >
                Clear Filters
              </Link>
            )}

          </div>

        </form>

        <nav
          className={styles.filters}
          aria-label="Troubleshooting categories"
        >

          {[
            { id: "", label: "All Problems" },
            { id: "authorization", label: "Yahoo" },
            { id: "historical", label: "Records" },
            { id: "newsletter", label: "Newsletter & Email" },
            { id: "trade", label: "Trade Hub" },
            { id: "documentaries", label: "Awards & Video" },
            { id: "infrastructure", label: "Website" },
          ].map(item => {

            const next = new URLSearchParams();

            if (query) {
              next.set("q", query);
            }

            if (item.id) {
              next.set("category", item.id);
            }

            const suffix = next.toString();

            return (
              <Link
                key={item.id}
                href={
                  "/commissioner/system" +
                  (suffix ? `?${suffix}` : "")
                }
                prefetch={false}
                className={styles.filter}
                aria-current={
                  category === item.id
                    ? "page"
                    : undefined
                }
                style={{
                  background:
                    category === item.id
                      ? "#65d1a6"
                      : "transparent",
                  color:
                    category === item.id
                      ? "#10271e"
                      : "#b7c9be",
                  textDecoration: "none",
                }}
              >
                {item.label}
              </Link>
            );
          })}

        </nav>

        <p className="muted">
          {issues.length} troubleshooting topics
        </p>

        {issues.length === 0 && (
          <div className={styles.panel}>
            <h2>No matching topics</h2>
            <p>
              Try a shorter search or clear
              the category filter.
            </p>
          </div>
        )}

        {issues.map(issue => (
          <details
            key={issue.id}
            id={issue.id}
            className={styles.issue}
            open={issues.length === 1}
          >

            <summary>

              <span className={styles.summaryTitle}>
                {issue.title}
              </span>

            </summary>

            <div className={styles.body}>

              <h3>Possible causes</h3>

              <ul>
                {issue.possibleCauses.map(
                  cause => (
                    <li key={cause}>
                      {cause}
                    </li>
                  )
                )}
              </ul>

              <h3>What to do</h3>

              <ol>
                {issue.steps.map(step => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              <h3>How to confirm it is fixed</h3>

              <p>{issue.verification}</p>

              <div className={styles.actions}>

                {issue.links.map(link =>
                  link.href.startsWith("https://")
                    ? (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.button}
                      >
                        {link.label}
                      </a>
                    )
                    : (
                      <Link
                        key={link.href}
                        href={link.href}
                        prefetch={false}
                        className={styles.button}
                      >
                        {link.label}
                      </Link>
                    )
                )}

              </div>

              <div className={styles.note}>
                {issue.escalation}
              </div>

            </div>

          </details>
        ))}

      </section>

      <section className={styles.section}>

        <h2>ADVANCED DIAGNOSTICS</h2>

        <details className={styles.group}>

          <summary>
            <span className={styles.summaryTitle}>
              Documentary Production Readiness
            </span>
          </summary>

          <div className={styles.body}>

            <p>
              Infrastructure indicators:{" "}
              {verifiedInfrastructure}/
              {infrastructureCount}
            </p>

            <p>
              Current archive season:{" "}
              {documentaries.currentSeason}
            </p>

            <p>
              Authorized automatic media budget: $
              {(
                documentaries.executionPolicy
                  .authorizedBudgetCents / 100
              ).toFixed(2)}
            </p>

            <h3>Activation requirements</h3>

            {documentaries.activationRequirements.map(
              requirement => (
                <div
                  className={styles.requirement}
                  key={requirement}
                >
                  <div className={
                    styles.requirementHeader
                  }>
                    <strong>{requirement}</strong>
                    <span className={styles.count}>
                      PENDING
                    </span>
                  </div>
                </div>
              )
            )}

            <div className={styles.actions}>

              <Link
                href="/api/documentaries/readiness"
                prefetch={false}
                className={styles.button}
              >
                Full Documentary Readiness JSON
              </Link>

            </div>

          </div>

        </details>

        <details className={styles.group}>

          <summary>
            <span className={styles.summaryTitle}>
              Trade Hub Production Readiness
            </span>
          </summary>

          <div className={styles.body}>

            <p>
              Verified requirements:{" "}
              {tradeHub.verifiedRequirementCount}/
              {tradeHub.totalRequirements}
            </p>

            {tradeHub.requirements.map(
              requirement => (
                <div
                  key={requirement.key}
                  className={styles.requirement}
                >

                  <div className={
                    styles.requirementHeader
                  }>

                    <strong>
                      {requirement.label}
                    </strong>

                    <span className={
                      requirement.verified
                        ? styles.good
                        : styles.count
                    }>
                      {requirement.verified
                        ? "VERIFIED"
                        : "PENDING"}
                    </span>

                  </div>

                </div>
              )
            )}

            <div className={styles.actions}>

              <Link
                href="/api/trade-hub/blti/readiness"
                prefetch={false}
                className={styles.button}
              >
                Full Trade Readiness JSON
              </Link>

            </div>

          </div>

        </details>

        <details className={styles.group}>

          <summary>
            <span className={styles.summaryTitle}>
              Documentary Season Queue
            </span>
          </summary>

          <div className={styles.body}>

            <p>
              Readiness-only queue.
              No production jobs are initiated
              from this report.
            </p>

            {documentaries.queue.map(item => (
              <div
                key={item.season}
                className={styles.requirement}
              >

                <h3>Season {item.season}</h3>

                <span className={styles.count}>
                  {item.production.status
                    .replace(/-/g, " ")
                    .toUpperCase()}
                </span>

                <p>{item.nextAction}</p>

                <Link
                  href={`/seasons/${item.season}`}
                  className={styles.button}
                >
                  Season Archive
                </Link>

              </div>
            ))}

          </div>

        </details>

        <details className={styles.group}>

          <summary>
            <span className={styles.summaryTitle}>
              Deployment & Production Reports
            </span>
          </summary>

          <div className={styles.body}>

            <p>
              Use actual provider logs and
              production evidence when
              investigating failures.
            </p>

            <div className={styles.actions}>

              <Link
                href="/api/commissioner/production-audit"
                prefetch={false}
                className={styles.button}
              >
                Full Production Audit JSON
              </Link>

              <a
                href="https://github.com/tlaird29/the-boys-league-hq/actions"
                target="_blank"
                rel="noreferrer"
                className={styles.button}
              >
                GitHub Actions
              </a>

              <a
                href="https://vercel.com/the-boys-01d0/the-boys-league-hq/deployments"
                target="_blank"
                rel="noreferrer"
                className={styles.button}
              >
                Vercel Deployments
              </a>

            </div>

          </div>

        </details>

      </section>

      <p className="muted">
        This center provides troubleshooting
        guidance and application readiness
        reports, not live provider health
        checks. Viewing it does not send emails,
        retrieve Yahoo data, modify records,
        generate media or initiate spending.
      </p>

      <div className={styles.actions}>

        <Link
          href="/commissioner"
          className={styles.button}
        >
          Return to Commissioner HQ
        </Link>

      </div>

    </main>
  );
}
