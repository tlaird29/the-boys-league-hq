import Link from "next/link";

import {
  redirect,
} from "next/navigation";

import {
  commissioner,
} from "../../../lib/server-auth";

import {
  db,
} from "../../../lib/yahoo";

import {
  getHistoricalAccessPolicy,
} from "../../../lib/historical-access-policy";

import {
  approveRegisteredAnnualAwards,
  getAnnualAwardApprovalReadiness,
  loadRegisteredAnnualAwardReview,
  type RegisteredAnnualAwardReview,
} from "../../../lib/annual-award-approval-service";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

type AwardReviewSelection = {
  season: number;
  approvalRevision: string;
};

function parseSelection(
  year: unknown,

  revision: unknown
): AwardReviewSelection | null {

  if (
    typeof year !== "string" ||
    !/^\d{4}$/.test(year) ||
    typeof revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(revision)
  ) {
    return null;
  }

  const season =
    Number(year);

  if (
    season < 2020 ||
    season > 2100
  ) {
    return null;
  }

  return {
    season,

    approvalRevision:
      revision,
  };
}

function reviewHref(
  selection: AwardReviewSelection,

  notice?: string
): string {

  const params =
    new URLSearchParams({
      year:
        String(selection.season),

      revision:
        selection.approvalRevision,
    });

  if (notice) {
    params.set(
      "notice",
      notice
    );
  }

  return (
    "/commissioner/season-finales?" +
    params.toString()
  );
}

async function approveAnnualAwardsAction(
  formData: FormData
) {
  "use server";

  const user =
    await commissioner();

  const configuredId =
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim();

  if (
    !user ||
    !configuredId ||
    user.id !== configuredId
  ) {
    redirect("/login");
  }

  const selection =
    parseSelection(
      formData.get("year"),
      formData.get("revision")
    );

  if (!selection) {
    redirect(
      "/commissioner/approvals"
    );
  }

  if (
    formData.get("reviewed") !== "yes" ||
    !getAnnualAwardApprovalReadiness()
      .approvalEnabled
  ) {
    redirect(
      reviewHref(
        selection,
        "review-required"
      )
    );
  }

  let notice =
    "approval-unavailable";

  try {

    const result =
      await approveRegisteredAnnualAwards(
        db(),
        {
          season:
            selection.season,

          approvalRevision:
            selection.approvalRevision,

          commissionerId:
            user.id,

          commissionerAuthenticated: true,

          confirmedExactReview: true,
        }
      );

    if (
      result.status === "approved" ||
      result.status === "already-approved"
    ) {
      notice =
        "approval-recorded";
    } else if (
      result.status ===
        "reconciliation-required"
    ) {
      notice =
        "reconciliation-required";
    }

  } catch {
    notice =
      "reconciliation-required";
  }

  redirect(
    reviewHref(
      selection,
      notice
    )
  );
}

function AnnualAwardReviewPanel({
  review,

  notice,
}: {
  review: RegisteredAnnualAwardReview;

  notice?: string | string[];
}) {

  return (
    <section
      className="card"
      style={{
        marginTop: 18,
      }}
    >

      <div className="kicker">
        {review.season} • ANNUAL AWARDS
      </div>

      <h2>
        FINAL AWARD REVIEW
      </h2>

      <p className="muted">
        Review the seven calculated awards
        and seven proposed annual honors.
        Approval applies only to this
        exact edition.
      </p>

      <div className="label">
        REVISION {review.revision}
        {" • "}
        {review.status.toUpperCase()}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
          marginTop: 18,
        }}
      >

        {review.review.awards.map(
          award => (

            <article
              className="card"
              key={award.id}
            >

              <div className="label">
                {award.method === "automatic"
                  ? "CALCULATED AWARD"
                  : "COMMISSIONER REVIEW"}
              </div>

              <h3>
                {award.icon}
                {" "}
                {award.name}
              </h3>

              {award.recipients.map(
                (recipient, index) => (

                  <div
                    key={
                      `${recipient.managerId}:` +
                      `${recipient.playerName ?? ""}:` +
                      index
                    }
                    style={{
                      marginTop: 12,
                    }}
                  >

                    <strong>
                      {recipient.managerName}
                    </strong>

                    <div className="muted">
                      {recipient.teamName}

                      {recipient.playerName
                        ? ` • ${recipient.playerName}`
                        : ""}
                    </div>

                    {typeof recipient.value ===
                      "number" && (
                        <p>
                          {recipient.value}
                          {" "}
                          {recipient.unit ?? ""}
                        </p>
                      )}

                    <p className="muted">
                      {recipient.evidence}
                    </p>

                  </div>
                )
              )}

              <p className="muted">
                {award.explanation}
              </p>

            </article>
          )
        )}

      </div>

      {review.status === "approved" ? (

        <div
          style={{
            marginTop: 24,
          }}
        >
          <h3
            style={{
              color: "#48d6a8",
            }}
          >
            COMMISSIONER APPROVAL COMPLETE
          </h3>

          <p className="muted">
            This award edition has been approved.
            Publication remains separately
            controlled.
          </p>
        </div>

      ) : (

        <form
          action={
            approveAnnualAwardsAction
          }
          style={{
            marginTop: 24,
          }}
        >

          <input
            type="hidden"
            name="year"
            value={review.season}
          />

          <input
            type="hidden"
            name="revision"
            value={
              review.approvalRevision
            }
          />

          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              marginBottom: 18,
            }}
          >

            <input
              type="checkbox"
              name="reviewed"
              value="yes"
              required
            />

            <span>
              I have reviewed all 14 annual
              awards, including their recipients
              and supporting evidence, and
              approve this exact edition.
            </span>

          </label>

          <button
            type="submit"
            className="button"
          >
            APPROVE ANNUAL AWARDS
          </button>

          <p className="muted">
            Leave the edition unapproved if
            any recipient or supporting
            evidence requires a revision.
          </p>

        </form>
      )}

      {review.status === "pending" &&
        notice ===
          "reconciliation-required" && (

          <p className="muted">
            Approval could not be confirmed.
            Refresh to check the saved edition
            before attempting another approval.
          </p>
        )}

      {review.status === "pending" &&
        (
          notice === "approval-unavailable" ||
          notice === "review-required"
        ) && (

          <p className="muted">
            Confirm the current award edition
            is accurate before approving.
          </p>
        )}

    </section>
  );
}

export default async function SeasonFinalesPage({
  searchParams,
}: {
  searchParams: Promise<{
    year?: string | string[];

    revision?: string | string[];

    notice?: string | string[];
  }>;
}) {

  const user =
    await commissioner();

  if (!user) {
    return (
      <main className="shell">

        <h1>
          COMMISSIONER SIGN IN REQUIRED
        </h1>

        <Link
          href="/login"
          className="button"
        >
          Sign in
        </Link>

      </main>
    );
  }

  const params =
    await searchParams;

  const selection =
    parseSelection(
      params.year,
      params.revision
    );

  const readiness =
    getAnnualAwardApprovalReadiness();

  const configuredId =
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim();

  const authorized =
    !!configuredId &&
    user.id === configuredId &&
    readiness.approvalEnabled;

  let review:
    RegisteredAnnualAwardReview | null =
      null;

  if (
    selection &&
    authorized
  ) {
    try {

      review =
        await loadRegisteredAnnualAwardReview(
          db(),
          {
            ...selection,

            commissionerId:
              user.id,
          }
        );

    } catch {
      review = null;
    }
  }

  const historical =
    getHistoricalAccessPolicy();

  const legacyReadAllowed =
    historical.historicalRecordStorageAllowed &&
    !!configuredId &&
    user.id === configuredId;

  const legacy =
    !selection && legacyReadAllowed
      ? await db()
          .from("season_finale_drafts")
          .select(
            "year,status,prepared_at,analysis,commissioner_notes"
          )
          .order(
            "year",
            {
              ascending: false,
            }
          )
      : null;

  return (
    <main className="shell">

      <div className="kicker">
        THE BOYS • COMMISSIONER HQ
      </div>

      <h1>
        SEASON FINALE QUEUE
      </h1>

      <p className="muted">
        After Yahoo confirms every
        championship-week matchup is final,
        the scheduled job prepares a
        verified season review.
        Nothing is published automatically.
      </p>

      {selection ? (

        !authorized ? (

          <section className="card">

            <h2>
              AWAITING ACTIVATION
            </h2>

            <p className="muted">
              Annual award reviews remain
              locked until historical
              authorization and production
              verification are complete.
            </p>

            {readiness.blockers.length > 0 && (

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

        ) : review ? (

          <AnnualAwardReviewPanel
            review={review}
            notice={params.notice}
          />

        ) : (

          <section className="card">

            <h2>
              REVIEW UNAVAILABLE
            </h2>

            <p className="muted">
              This award edition is unavailable
              or no longer current. Open the
              latest review from the approval
              center.
            </p>

          </section>
        )

      ) : !legacyReadAllowed ? (

        <section className="card">

          <h2>
            NO DRAFTS YET
          </h2>

          <p className="muted">
            The season finale workflow is
            waiting for verified historical
            authorization and production
            activation.
          </p>

        </section>

      ) : legacy?.error ? (

        <section className="card">

          <p>
            Draft storage is not ready.
            Run the included Supabase
            SQL migration first.
          </p>

        </section>

      ) : !legacy?.data?.length ? (

        <section className="card">

          <h2>
            NO DRAFTS YET
          </h2>

          <p className="muted">
            The automation is waiting for a
            verified completed championship
            and working Yahoo API access.
          </p>

        </section>

      ) : legacy.data.map(d => {

        const a =
          d.analysis as {
            gamesAnalyzed?: number;

            weeksAnalyzed?: number;

            highest?: {
              team: string;
              points: number;
              week: number;
            };

            lowest?: {
              team: string;
              points: number;
              week: number;
            };
          } | null;

        return (

          <section
            className="card"
            key={d.year}
            style={{
              marginTop: 18,
            }}
          >

            <div className="label">
              {d.year}
              {" • "}
              {d.status
                ?.replaceAll("_", " ")
                .toUpperCase()}
            </div>

            <h2>
              {d.year} SEASON RECEIPTS
            </h2>

            <p className="muted">
              Prepared{" "}
              {d.prepared_at
                ? new Date(
                    d.prepared_at
                  ).toLocaleDateString()
                : "—"}
              . {a?.gamesAnalyzed ?? 0}
              {" "}matchups across{" "}
              {a?.weeksAnalyzed ?? 0}
              {" "}weeks.
            </p>

            <p>
              🔥 Top score:{" "}
              {a?.highest
                ? `${a.highest.team} — ${a.highest.points} (Week ${a.highest.week})`
                : "Pending"}
            </p>

            <p>
              💀 Low score:{" "}
              {a?.lowest
                ? `${a.lowest.team} — ${a.lowest.points} (Week ${a.lowest.week})`
                : "Pending"}
            </p>

            <p className="muted">
              This is an analysis draft.
              Official annual awards and
              completed documentaries require
              their separate final reviews.
            </p>

          </section>
        );
      })}

      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginTop: 24,
        }}
      >

        <Link
          href="/commissioner"
          className="button"
        >
          ← Commissioner HQ
        </Link>

        <Link
          href="/commissioner/approvals"
          className="button"
        >
          Approval Center
        </Link>

      </div>

    </main>
  );
}