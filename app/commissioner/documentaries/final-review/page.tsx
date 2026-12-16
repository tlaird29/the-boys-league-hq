import Link from "next/link";

import { redirect } from "next/navigation";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  db,
} from "../../../../lib/yahoo";

import {
  getHistoricalAccessPolicy,
} from "../../../../lib/historical-access-policy";

import {
  approveSeasonVideo,
  getSeasonVideoApprovalRevision,
  getSeasonVideoServiceReadiness,
} from "../../../../lib/season-video-review-service";

import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "../../../../lib/season-video-final-review";

import {
  DOCUMENTARY_STORAGE_POLICY,
  getDocumentaryObjectPath,
} from "../../../../lib/documentary-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type FinalReview = SeasonVideoIdentity & {
  approvalRevision: string;
  storagePath: string;
  byteLength: number;
  durationSeconds: number;
  inspectedAt: string;
  status: "pending" | "approved";
  approvedAt: string | null;
};

type ReviewSelection = {
  season: number;
  approvalRevision: string;
};

function parseSelection(
  year: unknown,
  revision: unknown
): ReviewSelection | null {

  if (
    typeof year !== "string" ||
    !/^\d{4}$/.test(year) ||
    typeof revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(revision)
  ) {
    return null;
  }

  const season = Number(year);

  if (
    season < 2020 ||
    season > 2100
  ) {
    return null;
  }

  return {
    season,
    approvalRevision: revision,
  };
}

async function verifiedCommissioner() {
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
    return null;
  }

  return user;
}

function playbackAuthorized(): boolean {
  const access =
    getHistoricalAccessPolicy();

  return (
    access.historicalRecordStorageAllowed &&
    access.documentaryProductionAllowed &&
    access.documentaryPublicationAllowed &&
    getSeasonVideoServiceReadiness()
      .approvalEnabled &&
    process.env.DOCUMENTARY_COMMISSIONER_PLAYBACK ===
      "enabled"
  );
}

async function loadFinalReview(
  selection: ReviewSelection
): Promise<FinalReview | null> {

  if (!playbackAuthorized()) {
    return null;
  }

  const authorizationReference =
    process.env
      .HISTORICAL_FINALE_AUTHORIZATION_REFERENCE
      ?.trim();

  if (!authorizationReference) {
    return null;
  }

  const { data, error } =
    await db().rpc(
      "get_documentary_final_review",
      {
        p_season:
          selection.season,

        p_approval_revision:
          selection.approvalRevision,

        p_authorization_reference:
          authorizationReference,
      }
    );

  if (
    error ||
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    return null;
  }

  const review =
    data as FinalReview;

  if (
    !validSeasonVideoIdentity(review) ||
    review.season !== selection.season ||
    review.approvalRevision !==
      selection.approvalRevision ||
    getSeasonVideoApprovalRevision(review) !==
      review.approvalRevision ||
    review.storagePath !==
      getDocumentaryObjectPath(
        review.season,
        review.revision,
        review.videoFingerprint
      ) ||
    !Number.isSafeInteger(review.byteLength) ||
    review.byteLength <= 0 ||
    review.byteLength >
      DOCUMENTARY_STORAGE_POLICY
        .maximumFileBytes ||
    !Number.isFinite(review.durationSeconds) ||
    review.durationSeconds < 115 ||
    review.durationSeconds > 125 ||
    !Number.isFinite(
      Date.parse(review.inspectedAt)
    ) ||
    Date.parse(review.inspectedAt) > Date.now() ||
    (
      review.status !== "pending" &&
      review.status !== "approved"
    )
  ) {
    return null;
  }

  if (
    review.status === "pending" &&
    review.approvedAt !== null
  ) {
    return null;
  }

  if (
    review.status === "approved" &&
    (
      typeof review.approvedAt !== "string" ||
      !Number.isFinite(
        Date.parse(review.approvedAt)
      ) ||
      Date.parse(review.approvedAt) <
        Date.parse(review.inspectedAt) ||
      Date.parse(review.approvedAt) >
        Date.now()
    )
  ) {
    return null;
  }

  return review;
}

async function getPrivatePlaybackUrl(
  review: FinalReview
): Promise<string | null> {

  if (!playbackAuthorized()) {
    return null;
  }

  const client =
    db();

  const bucketName =
    DOCUMENTARY_STORAGE_POLICY.bucket;

  const initial =
    await client.storage.getBucket(
      bucketName
    );

  if (
    initial.error ||
    !initial.data ||
    initial.data.public !== false
  ) {
    return null;
  }

  const signed =
    await client.storage
      .from(bucketName)
      .createSignedUrl(
        review.storagePath,
        DOCUMENTARY_STORAGE_POLICY
          .signedUrlLifetimeSeconds
      );

  if (
    signed.error ||
    !signed.data?.signedUrl
  ) {
    return null;
  }

  const final =
    await client.storage.getBucket(
      bucketName
    );

  if (
    final.error ||
    !final.data ||
    final.data.public !== false
  ) {
    return null;
  }

  const url =
    new URL(signed.data.signedUrl);

  const configuredUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (
    !configuredUrl ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.origin !==
      new URL(configuredUrl).origin
  ) {
    return null;
  }

  return url.toString();
}

function reviewHref(
  selection: ReviewSelection,
  notice?: string
): string {
  const params = new URLSearchParams({
    year: String(selection.season),

    revision:
      selection.approvalRevision,
  });

  if (notice) {
    params.set("notice", notice);
  }

  return (
    "/commissioner/documentaries/final-review?" +
    params.toString()
  );
}

async function approveFinalVideo(
  formData: FormData
) {
  "use server";

  const user =
    await verifiedCommissioner();

  if (!user) {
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
    !playbackAuthorized()
  ) {
    redirect(
      reviewHref(
        selection,
        "review-required"
      )
    );
  }

  let notice = "approval-unavailable";

  try {
    // Reload the exact revision from trusted
    // storage before recording approval.

    const review =
      await loadFinalReview(selection);

    if (review) {

      const bucket =
        await db().storage.getBucket(
          DOCUMENTARY_STORAGE_POLICY.bucket
        );

      if (
        !bucket.error &&
        bucket.data?.public === false
      ) {
        const result =
          await approveSeasonVideo(
            db(),
            {
              identity: {
                season:
                  review.season,

                revision:
                  review.revision,

                sourceFingerprint:
                  review.sourceFingerprint,

                videoFingerprint:
                  review.videoFingerprint,
              },

              commissionerId:
                user.id,

              commissionerAuthenticated:
                true,
            }
          );

        if (
          result.status === "approved" ||
          result.status === "already-approved"
        ) {
          notice = "approval-recorded";

        } else if (
          result.status ===
            "reconciliation-required"
        ) {
          notice = "reconciliation-required";
        }
      }
    }

  } catch {
    notice =
      "reconciliation-required";
  }

  redirect(
    reviewHref(selection, notice)
  );
}

export default async function FinalReviewPage({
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

  const params =
    await searchParams;

  const selection =
    parseSelection(
      params.year,
      params.revision
    );

  const verifiedUser =
    await verifiedCommissioner();

  const readiness =
    getSeasonVideoServiceReadiness();

  const authorized =
    !!verifiedUser &&
    playbackAuthorized();

  let review: FinalReview | null =
    null;

  let playbackUrl: string | null =
    null;

  if (
    authorized &&
    selection
  ) {
    try {
      review =
        await loadFinalReview(
          selection
        );

      if (review) {
        playbackUrl =
          await getPrivatePlaybackUrl(
            review
          );
      }

    } catch {
      review = null;
      playbackUrl = null;
    }
  }

  return (
    <main className="shell">

      <div className="kicker">
        THE BOYS • ORIGINAL PRODUCTIONS
      </div>

      <h1>FINAL DOCUMENTARY REVIEW</h1>

      <p className="muted">
        Review the verified season recap video
        and approve its exact revision.
        Publication is controlled separately.
      </p>

      {!authorized ? (
        <section className="card">
          <div className="kicker">
            PRODUCTION SAFEGUARDS
          </div>

          <h2>AWAITING ACTIVATION</h2>

          <p className="muted">
            Private documentary playback and
            final commissioner approval remain
            disabled until authorization and
            production verification are complete.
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

      ) : !selection ? (
        <section className="card">
          <h2>SELECT A DOCUMENTARY</h2>

          <p className="muted">
            Open the current video revision
            from your commissioner approval
            center or approval email.
          </p>
        </section>

      ) : !review ? (
        <section className="card">
          <h2>REVIEW UNAVAILABLE</h2>

          <p className="muted">
            The requested revision is unavailable,
            no longer current, or not verified.
            Return to the approval center.
          </p>
        </section>

      ) : (
        <section className="card">

          <div className="kicker">
            {review.season} SEASON RECAP
          </div>

          <h2>
            REVISION {review.revision}
          </h2>

          <p className="muted">
            Verified duration:{" "}
            {Math.round(
              review.durationSeconds
            )} seconds
          </p>

          {playbackUrl ? (
            <video
              key={review.videoFingerprint}
              src={playbackUrl}
              controls
              preload="metadata"
              style={{
                display: "block",
                width: "100%",
                maxWidth: 960,
                borderRadius: 10,
                background: "#000",
                margin: "18px 0",
              }}
            />
          ) : (
            <p className="muted">
              Private playback could not be
              established. Refresh before
              attempting approval.
            </p>
          )}

          {review.status === "approved" ? (
            <>
              <h3
                style={{
                  color: "#48d6a8",
                }}
              >
                COMMISSIONER APPROVAL COMPLETE
              </h3>

              <p className="muted">
                This video has been approved.
                Publication remains separately
                controlled.
              </p>
            </>

          ) : playbackUrl ? (
            <form action={approveFinalVideo}>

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
                  gap: 10,
                  alignItems: "flex-start",
                  margin: "18px 0",
                }}
              >
                <input
                  type="checkbox"
                  name="reviewed"
                  value="yes"
                  required
                />

                <span>
                  I have watched the finished
                  documentary and approve
                  this exact video revision.
                </span>
              </label>

              <button
                type="submit"
                className="button"
              >
                APPROVE FINAL DOCUMENTARY
              </button>

            </form>
          ) : null}

          {review.status === "pending" &&
            params.notice ===
              "reconciliation-required" && (
              <p className="muted">
                Approval could not be confirmed.
                Refresh and check the saved
                revision before retrying.
              </p>
            )}

          {review.status === "pending" &&
            (
              params.notice ===
                "approval-unavailable" ||
              params.notice ===
                "review-required"
            ) && (
              <p className="muted">
                Confirm review of the current
                video before approving.
              </p>
            )}

          {playbackUrl && (
            <p className="muted">
              Private playback links expire
              after 15 minutes. Refresh this
              page if playback expires.
            </p>
          )}

        </section>
      )}

      <nav
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginTop: 24,
        }}
      >
        <Link
          href="/commissioner/approvals"
          className="button"
        >
          APPROVAL CENTER
        </Link>

        <Link
          href="/commissioner/documentaries"
          className="button"
        >
          DOCUMENTARY HQ
        </Link>

        <Link
          href="/commissioner"
          className="button"
        >
          COMMISSIONER HQ
        </Link>
      </nav>

    </main>
  );
}