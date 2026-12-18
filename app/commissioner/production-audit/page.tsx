import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  getFinalProductionAudit,
} from "../../../lib/final-production-audit";

import {
  ACTIVATION_GUIDES,
} from "../../../lib/commissioner-support";

import {
  inspectProductionConfiguration,
} from "../../../lib/production-configuration-readiness";

import {
  buildCommissionerActivationOverview,
} from "../../../lib/commissioner-activation-overview";

import ActivationOverview from "./activation-overview";

import styles from "../support.module.css";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export default async function ProductionAuditPage() {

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

  const audit =
    getFinalProductionAudit();

  const configuration =
    inspectProductionConfiguration(
      process.env
    );

  const overview =
    buildCommissionerActivationOverview(
      audit,
      configuration
    );

  const percentage =
    audit.totalRequirements > 0
      ? Math.round(
          audit.verifiedRequirements /
          audit.totalRequirements * 100
        )
      : 0;

  const firstPending =
    audit.groups.find(
      group =>
        group.verifiedRequirements <
        group.totalRequirements
    );

  return (
    <main className={`shell ${styles.page}`}>

      <Link
        href="/commissioner"
        className={styles.back}
      >
        ← Commissioner HQ
      </Link>

      <div className="kicker">
        THE BOYS • RELEASE MANAGEMENT
      </div>

      <h1>ACTIVATION CENTER</h1>

      <p className="muted">
        Everything required to move the website
        into verified live operation.
      </p>

      <section className={styles.panel}>

        <div className={styles.eyebrow}>
          Current release status
        </div>

        <h2 className={styles.warning}>
          {overview.status ===
            "policy-review-required"
              ? "POLICY REVIEW REQUIRED"
              : "LIVE ACTIVATION BLOCKED"}
        </h2>

        <p>
          This is the production readiness
          checklist, not a measure of how much
          website code has been written.
        </p>

        <div className={styles.metrics}>

          <div className={styles.metric}>

            <span className={styles.eyebrow}>
              Requirements
            </span>

            <strong>
              {audit.totalRequirements}
            </strong>

          </div>

          <div className={styles.metric}>

            <span className={styles.eyebrow}>
              Verified live
            </span>

            <strong>
              {audit.verifiedRequirements}
            </strong>

          </div>

          <div className={styles.metric}>

            <span className={styles.eyebrow}>
              Remaining
            </span>

            <strong>
              {audit.pendingRequirements}
            </strong>

          </div>

        </div>

        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Production verification"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
        >

          <div
            className={styles.progressFill}
            style={{
              width: `${percentage}%`,
            }}
          />

        </div>

        <p className={styles.muted}>
          {percentage}% of production
          requirements recorded as verified.
        </p>

        {firstPending && (

          <div className={styles.note}>

            Recommended starting point:{" "}

            {
              ACTIVATION_GUIDES[firstPending.id]
                ?.title ?? firstPending.title
            }.

            Review the requirements before
            enabling production features.

          </div>

        )}

      </section>

      <ActivationOverview report={overview} />

      <section className={styles.section}>

        <h2>ACTIVATION CHECKLIST</h2>

        <p className="muted">
          Expand a category to see its
          requirements, responsible party
          and verification procedure.
        </p>

        {audit.groups.map(group => {

          const guide =
            ACTIVATION_GUIDES[group.id];

          const pending =
            group.totalRequirements -
            group.verifiedRequirements;

          return (
            <details
              className={styles.group}
              key={group.id}
              id={group.id}
            >

              <summary>

                <span
                  className={styles.summaryTitle}
                >
                  {guide?.title ?? group.title}
                </span>

                <span
                  className={
                    pending === 0
                      ? styles.good
                      : styles.count
                  }
                >
                  {pending === 0
                    ? "Verified"
                    : `${pending} pending`}
                </span>

              </summary>

              <div className={styles.body}>

                {guide && (

                  <>

                    <h3>
                      Responsible party
                    </h3>

                    <p>
                      {guide.owner}
                    </p>

                    <h3>
                      What needs to happen
                    </h3>

                    <p>
                      {guide.action}
                    </p>

                    <h3>
                      How to verify completion
                    </h3>

                    <p>
                      {guide.verification}
                    </p>

                    <div
                      className={styles.actions}
                    >

                      {guide.links.map(link =>
                        link.href.startsWith(
                          "https://"
                        )
                          ? (
                            <a
                              key={link.href}
                              href={link.href}
                              target="_blank"
                              rel="noreferrer"
                              className={
                                styles.button
                              }
                            >
                              {link.label}
                            </a>
                          )
                          : (
                            <Link
                              key={link.href}
                              href={link.href}
                              prefetch={false}
                              className={
                                styles.button
                              }
                            >
                              {link.label}
                            </Link>
                          )
                      )}

                    </div>

                  </>

                )}

                <h3>Detailed requirements</h3>

                {group.requirements.map(
                  requirement => (

                    <div
                      key={requirement.id}
                      className={
                        styles.requirement
                      }
                    >

                      <div
                        className={
                          styles.requirementHeader
                        }
                      >

                        <strong>
                          {requirement.title}
                        </strong>

                        <span
                          className={
                            requirement.verified
                              ? styles.good
                              : styles.count
                          }
                        >
                          {requirement.verified
                            ? "VERIFIED"
                            : "PENDING VERIFICATION"}
                        </span>

                      </div>

                      <p>
                        {requirement.description}
                      </p>

                    </div>

                  )
                )}

              </div>

            </details>
          );
        })}

      </section>

      <details className={styles.group}>

        <summary>

          <span className={styles.summaryTitle}>
            Authorization & Safety Controls
          </span>

        </summary>

        <div className={styles.body}>

          <h3>Authorization permissions</h3>

          {Object.entries(
            audit.authorizationFlags
          ).map(([name, allowed]) => (

            <div
              key={name}
              className={styles.requirement}
            >

              <div
                className={
                  styles.requirementHeader
                }
              >

                <strong>
                  {name.replace(
                    /([A-Z])/g,
                    " $1"
                  )}
                </strong>

                <span
                  className={
                    allowed
                      ? styles.good
                      : styles.count
                  }
                >
                  {allowed
                    ? "ALLOWED"
                    : "NOT ENABLED"}
                </span>

              </div>

            </div>

          ))}

          <h3>Production safeguards</h3>

          {Object.entries(
            audit.restrictions
          ).map(([name, intact]) => (

            <div
              key={name}
              className={styles.requirement}
            >

              <div
                className={
                  styles.requirementHeader
                }
              >

                <strong>
                  {name.replace(
                    /([A-Z])/g,
                    " $1"
                  )}
                </strong>

                <span
                  className={
                    intact
                      ? styles.good
                      : styles.count
                  }
                >
                  {intact
                    ? "ENFORCED"
                    : "REVIEW REQUIRED"}
                </span>

              </div>

            </div>

          ))}

        </div>

      </details>

      <details className={styles.group}>

        <summary>

          <span className={styles.summaryTitle}>
            Technical Audit & Limitations
          </span>

        </summary>

        <div className={styles.body}>

          <p>
            Persistent evidence tracking:{" "}
            {audit.evidencePersistenceImplemented
              ? "Implemented"
              : "Not implemented"}
          </p>

          <p>
            Live provider health checked:{" "}
            {audit.liveProviderHealthChecked
              ? "Yes"
              : "No"}
          </p>

          <p>
            Production environment
            configuration inspected:{" "}
            Yes — presence and selected
            input formats only.
          </p>

          <p>
            Production database verified:{" "}
            {configuration.database
              .databaseSchemaVerified
                ? "Yes"
                : "No"}
          </p>

          <p>
            External spending by this audit: $
            {(
              audit.auditOperations
                .amountSpentCents / 100
            ).toFixed(2)}
          </p>

          <p>
            The current report evaluates
            application policies, configuration
            and readiness requirements. It does
            not independently verify provider
            accounts, billing, production
            database permissions or actual
            scheduled executions.
          </p>

          <p>
            Requirements cannot be marked
            complete through this interface.
            Verified production evidence is
            required before activation.
          </p>

          <div className={styles.actions}>

            <Link
              href="/commissioner/production-configuration"
              prefetch={false}
              className={styles.button}
            >
              Configuration Details
            </Link>

            <Link
              href="/api/commissioner/production-audit"
              prefetch={false}
              className={styles.button}
            >
              Full Audit JSON
            </Link>

            <Link
              href="/commissioner/system"
              prefetch={false}
              className={styles.button}
            >
              Troubleshooting
            </Link>

          </div>

        </div>

      </details>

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