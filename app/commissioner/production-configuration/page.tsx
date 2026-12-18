import Link from "next/link";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  inspectProductionConfiguration,
} from "../../../lib/production-configuration-readiness";

import styles from "../support.module.css";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

function statusLabel(status: string): string {
  switch (status) {

    case "configured":
      return "CONFIGURED";

    case "missing":
      return "NOT CONFIGURED";

    case "invalid":
      return "REVIEW REQUIRED";

    case "disabled":
      return "DISABLED";

    case "enabled-review-required":
      return "ENABLED — REVIEW REQUIRED";

    default:
      return "NOT VERIFIED";
  }
}

export default async function
ProductionConfigurationPage() {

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

  const report =
    inspectProductionConfiguration(
      process.env
    );

  return (
    <main className={`shell ${styles.page}`}>

      <Link
        href="/commissioner/production-audit"
        className={styles.back}
      >
        ← Activation Center
      </Link>

      <div className="kicker">
        THE BOYS • PRODUCTION READINESS
      </div>

      <h1>PRODUCTION CONFIGURATION</h1>

      <p className="muted">
        Environment settings, activation
        safeguards and database preparation.
      </p>

      <section className={styles.panel}>

        <div className={styles.eyebrow}>
          Configuration status
        </div>

        <h2 className={styles.warning}>
          {report.status ===
            "configuration-review-required"
              ? "CONFIGURATION REVIEW REQUIRED"
              : report.configurationComplete
                ? "CONFIGURATION PRESENT"
                : "CONFIGURATION INCOMPLETE"}
        </h2>

        <p>
          This inspection checks configuration
          presence and selected input formats.
          It does not validate credentials,
          grant Yahoo authorization or enable
          production processing.
        </p>

        <div className={styles.metrics}>

          <div className={styles.metric}>
            <span className={styles.eyebrow}>
              Configured settings
            </span>
            <strong>
              {report.configuredFields}
              {" / "}
              {report.totalFields}
            </strong>
          </div>

          <div className={styles.metric}>
            <span className={styles.eyebrow}>
              Switches requiring review
            </span>
            <strong>
              {report.switchesRequiringReview}
            </strong>
          </div>

          <div className={styles.metric}>
            <span className={styles.eyebrow}>
              Database migrations
            </span>
            <strong>
              {
                report.database
                  .migrationChecklist.length
              }
            </strong>
          </div>

          <div className={styles.metric}>
            <span className={styles.eyebrow}>
              Live activation
            </span>
            <strong>BLOCKED</strong>
          </div>

        </div>

      </section>

      <section className={styles.section}>

        <h2>ENVIRONMENT SETTINGS</h2>

        {report.groups.map(group => (

          <details
            className={styles.group}
            key={group.id}
            open={!group.configurationComplete}
          >

            <summary>

              <strong className={styles.summaryTitle}>
                {group.title}
              </strong>

              <span className={styles.count}>
                {group.configured}
                {" / "}
                {group.total}
              </span>

            </summary>

            <div className={styles.body}>

              {group.fields.map(field => (

                <div
                  className={styles.requirement}
                  key={field.name}
                >

                  <div
                    className={
                      styles.requirementHeader
                    }
                  >

                    <strong
                      style={{
                        overflowWrap: "anywhere",
                      }}
                    >
                      {field.name}
                    </strong>

                    <span
                      className={
                        field.status === "configured"
                          ? styles.good
                          : styles.warning
                      }
                    >
                      {statusLabel(field.status)}
                    </span>

                  </div>

                </div>

              ))}

            </div>

          </details>

        ))}

        <p className={styles.muted}>
          Secret values, email addresses,
          account identifiers and API credentials
          are never included in this report.
        </p>

      </section>

      <section className={styles.section}>

        <h2>PRODUCTION SAFEGUARDS</h2>

        <div className={styles.panel}>

          <h3>
            {report.preproductionSwitchesSafe
              ? "Inspected production switches are disabled"
              : "Production switch review required"}
          </h3>

          <p>
            Do not enable Yahoo-dependent
            processing until authorization and
            production verification are complete.
          </p>

          {report.switches.map(item => (

            <div
              className={styles.requirement}
              key={item.name}
            >

              <div
                className={
                  styles.requirementHeader
                }
              >

                <strong
                  style={{
                    overflowWrap: "anywhere",
                  }}
                >
                  {item.name}
                </strong>

                <span
                  className={
                    item.status === "disabled"
                      ? styles.good
                      : styles.warning
                  }
                >
                  {statusLabel(item.status)}
                </span>

              </div>

              <p className={styles.muted}>
                Preproduction setting:
                {" "}
                {item.expectedPreproductionValue}
              </p>

            </div>

          ))}

        </div>

        <div className={styles.panel}>

          <h3>Independent BLTI automation</h3>

          <p>
            Current configuration:
            {" "}
            <strong>
              {
                report.independentCronStatus
                  .toUpperCase()
              }
            </strong>
          </p>

          <p>
            Independent player catalog,
            NFL performance and experimental
            valuation refreshes can be paused
            separately from Yahoo-dependent
            production activation.
          </p>

          <p>
            Official trade rulings are not
            activated by this configuration.
          </p>

        </div>

      </section>

      <section className={styles.section}>

        <h2>DATABASE PREFLIGHT</h2>

        <div className={styles.panel}>

          <h3 className={styles.warning}>
            PRODUCTION SCHEMA NOT VERIFIED
          </h3>

          <p>
            Green GitHub database tests confirm
            that the tested migration sequence
            works in an isolated environment.
            They do not establish that those
            migrations are installed in the
            production database.
          </p>

          <ol>
            <li>
              Confirm the existing database
              baseline and infrastructure.
            </li>

            <li>
              Confirm the recorded migration
              history and dependencies.
            </li>

            <li>
              Run the existing read-only
              production security preflight.
            </li>

            <li>
              Resolve failed or missing checks
              before activation.
            </li>

            <li>
              Verify private storage and
              remaining BLTI infrastructure
              separately.
            </li>
          </ol>

          <p className={styles.muted}>
            Read-only SQL audit:
          </p>

          <code
            style={{
              overflowWrap: "anywhere",
            }}
          >
            {report.database.auditFile}
          </code>

          <p>
            Expected security checks:
            {" "}
            <strong>
              {report.database.expectedSecurityChecks}
            </strong>
          </p>

        </div>

        <details className={styles.group}>

          <summary>

            <strong className={styles.summaryTitle}>
              Integrated migration checklist
            </strong>

            <span className={styles.count}>
              {
                report.database
                  .migrationChecklist.length
              }
            </span>

          </summary>

          <div className={styles.body}>

            <p>
              Existing baseline tables and
              migration history must be
              verified first. This is the
              integrated sequence tested by
              Batch 5E.1, not a complete
              fresh-install script.
            </p>

            <ol>

              {report.database
                .migrationChecklist.map(
                  migration => (

                    <li
                      key={migration.path}
                      style={{
                        overflowWrap: "anywhere",
                      }}
                    >

                      <code>
                        {migration.path}
                      </code>

                      <p className={styles.muted}>
                        Production installation:
                        {" "}
                        NOT VERIFIED
                      </p>

                    </li>

                  )
                )
              }

            </ol>

          </div>

        </details>

      </section>

      <section className={styles.section}>

        <h2>RELEASE REQUIREMENTS</h2>

        <div className={styles.panel}>

          <ul>
            <li>
              Yahoo authorization scope
              independently confirmed.
            </li>

            <li>
              Production database permissions
              independently verified.
            </li>

            <li>
              Commissioner email delivery
              independently verified.
            </li>

            <li>
              Private documentary storage
              independently verified.
            </li>

            <li>
              Production AI and media spending
              approved and verified.
            </li>

            <li>
              First eligible forward-only
              newsletter edition confirmed.
            </li>

            <li>
              Commissioner approval preserved
              for publication.
            </li>
          </ul>

          <div className={styles.note}>
            Historical newsletter backfill
            remains prohibited. This page
            cannot activate imports, send email,
            generate newsletters, render videos
            or publish records.
          </div>

        </div>

      </section>

      <div className={styles.actions}>

        <Link
          href="/commissioner/production-audit"
          className={styles.button}
        >
          Return to Activation Center
        </Link>

        <Link
          href="/commissioner"
          className={styles.button}
        >
          Commissioner HQ
        </Link>

      </div>

    </main>
  );
}