import Link from "next/link";
import { commissioner } from "../../../lib/server-auth";
import {
  MANUAL_APPROVALS,
  MANUAL_POLICY,
  MANUAL_SECTIONS,
} from "../../../lib/commissioner-operating-manual";
import styles from "../support.module.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function CommissionerManualPage() {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>COMMISSIONER SIGN IN REQUIRED</h1>
        <Link href="/login" className="button">
          Commissioner Sign In
        </Link>
      </main>
    );
  }

  return (
    <main className={`shell ${styles.page}`}>
      <Link href="/commissioner" className={styles.back}>
        ← Commissioner HQ
      </Link>
      <div className="kicker">THE BOYS • COMMISSIONER</div>
      <h1>COMMISSIONER OPERATING MANUAL</h1>
      <p className="muted">
        Your weekly and annual responsibilities, plus what to do when an
        automated workflow needs attention.
      </p>

      <section className={styles.panel} aria-labelledby="manual-overview">
        <h2 id="manual-overview">Three routine approvals after activation</h2>
        <p className={styles.note}>
          This is an operating guide, not a live readiness report. Live publishing,
          delivery and official trade rulings remain subject to their existing
          authorization and verification gates.
        </p>
        <p>
          No automatic approval. Planned notification policy allows up to{" "}
          {MANUAL_POLICY.maximumRemindersPerRevision} reminder per revision.
          Automatic email delivery is not enabled by this manual.
        </p>
        <div className={styles.actions}>
          <Link href="/commissioner/approvals" className={styles.button} prefetch={false}>
            Open Approval Center
          </Link>
          <Link href="/commissioner/production-audit" className={styles.button} prefetch={false}>
            Check Activation
          </Link>
        </div>
      </section>

      {MANUAL_SECTIONS.filter(section => section.id === "before-activation").map(section => (
        <section key={section.id} id={section.id} className={styles.section}>
          <h2>{section.title}</h2>
          <div className={styles.panel}>
            <p>{section.description}</p>
            <div className={styles.body}>
              <ol>{section.steps.map(step => <li key={step}>{step}</li>)}</ol>
            </div>
            <div className={styles.actions}>
              {section.links.map(link => (
                <Link key={link.href} href={link.href} className={styles.button} prefetch={false}>{link.label}</Link>
              ))}
            </div>
          </div>
        </section>
      ))}

      <section className={styles.section} aria-labelledby="manual-approvals">
        <h2 id="manual-approvals">Approval workflows</h2>
        {MANUAL_APPROVALS.map(workflow => (
          <details key={workflow.category} className={styles.group} open>
            <summary>
              <span className={styles.summaryTitle}>{workflow.title}</span>
            </summary>
            <div className={styles.body}>
              <p>{workflow.frequency} · {workflow.initialNotification}</p>
              <ol>{workflow.steps.map(step => <li key={step}>{step}</li>)}</ol>
              <h3>Confirm completion</h3>
              <p>{workflow.verify}</p>
              <p>Planned reminder: {workflow.reminder}.</p>
              <div className={styles.actions}>
                {workflow.links.map(link => (
                  <Link key={link.href} href={link.href} className={styles.button} prefetch={false}>{link.label}</Link>
                ))}
              </div>
            </div>
          </details>
        ))}
      </section>

      {MANUAL_SECTIONS.filter(section => section.id !== "before-activation").map(section => (
        <section key={section.id} id={section.id} className={styles.section}>
          <h2>{section.title}</h2>
          <div className={styles.panel}>
            <p>{section.description}</p>
            <div className={styles.body}>
              <ol>{section.steps.map(step => <li key={step}>{step}</li>)}</ol>
            </div>
            <div className={styles.actions}>
              {section.links.map(link => (
                <Link key={link.href} href={link.href} className={styles.button} prefetch={false}>{link.label}</Link>
              ))}
            </div>
          </div>
        </section>
      ))}
    </main>
  );
}
