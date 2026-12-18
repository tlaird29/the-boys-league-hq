import Link from "next/link";

import {
  activationSystemStatusLabel,
  type buildCommissionerActivationOverview,
} from "../../../lib/commissioner-activation-overview";

import styles from "../support.module.css";

type ActivationOverviewReport = ReturnType<
  typeof buildCommissionerActivationOverview
>;

type Props = {
  report: ActivationOverviewReport;
};

export default function ActivationOverview({
  report,
}: Props) {

  return (
    <section className={styles.section}>

      <h2>PRODUCTION CONTROL CENTER</h2>

      <div className={styles.panel}>

        <div className={styles.eyebrow}>
          Recommended next action
        </div>

        <h2>
          {report.nextAction.title}
        </h2>

        <p>
          {report.nextAction.description}
        </p>

        <div className={styles.actions}>

          <Link
            href={report.nextAction.href}
            prefetch={false}
            className={styles.button}
          >
            Review Next Action
          </Link>

          <Link
            href="/commissioner/production-configuration"
            prefetch={false}
            className={styles.button}
          >
            Production Configuration
          </Link>

        </div>

      </div>

      <div className={styles.panel}>

        <div className={styles.metrics}>

          <div className={styles.metric}>

            <span className={styles.eyebrow}>
              Configured Settings
            </span>

            <strong>
              {report.configuredFields}
              {" / "}
              {report.totalFields}
            </strong>

          </div>

          <div className={styles.metric}>

            <span className={styles.eyebrow}>
              Switches To Review
            </span>

            <strong>
              {report.switchesRequiringReview}
            </strong>

          </div>

          <div className={styles.metric}>

            <span className={styles.eyebrow}>
              Production Requirements
            </span>

            <strong>
              {report.pendingRequirements}
            </strong>

          </div>

        </div>

        {report.systems.map(system => (

          <div
            className={styles.requirement}
            key={system.id}
          >

            <div
              className={
                styles.requirementHeader
              }
            >

              <strong>
                {system.title}
              </strong>

              <span
                className={
                  system.status ===
                    "configuration-present"
                      ? styles.good
                      : styles.warning
                }
              >
                {
                  activationSystemStatusLabel(
                    system.status
                  )
                }
              </span>

            </div>

            <p>
              {system.description}
            </p>

            <div className={styles.actions}>

              <Link
                href={system.href}
                prefetch={false}
                className={styles.button}
              >
                {system.action}
              </Link>

            </div>

          </div>

        ))}

      </div>

      <details className={styles.group}>

        <summary>

          <span className={styles.summaryTitle}>
            Release Safeguards
          </span>

          <span className={styles.warning}>
            ACTIVATION BLOCKED
          </span>

        </summary>

        <div className={styles.body}>

          <ul>

            <li>
              Expanded Yahoo authorization
              requires independent verification.
            </li>

            <li>
              Production database permissions
              require independent verification.
            </li>

            <li>
              Newsletter, award and documentary
              commissioner approval remains
              mandatory.
            </li>

            <li>
              Historical newsletter backfill
              remains prohibited.
            </li>

            <li>
              This control center cannot enable
              production processing or
              authorize spending.
            </li>

          </ul>

          <p>
            External spending by this overview:
            {" $"}
            {(
              report.operations
                .amountSpentCents / 100
            ).toFixed(2)}
          </p>

        </div>

      </details>

    </section>
  );
}