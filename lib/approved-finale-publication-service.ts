import "server-only";

import { createHash } from "node:crypto";

import {
  createClient,
  type SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  prepareAuthorizedAnnualPublication,
} from "./annual-season-publication-service";

import type {
  AnnualAwardReview,
} from "./annual-award-review";

import {
  DOCUMENTARY_STORAGE_POLICY,
  getDocumentaryObjectPath,
} from "./documentary-storage";

export const APPROVED_FINALE_PUBLICATION_POLICY =
  Object.freeze({
    atomicAwardPublicationImplemented: true,
    atomicDocumentaryPublicationImplemented: true,

    commissionerApprovalRequired: true,
    exactRevisionRequired: true,
    privateStorageRequired: true,
    readBackVerificationRequired: true,

    productionPublicationVerified: false,
    automaticPublicationEnabled: false,

    maximumAwardsPerRun: 1,
    maximumDocumentariesPerRun: 1,

    automaticApprovalEnabled: false,
    historicalNewsletterBackfillEnabled: false,
    maximumAutomaticSpendingCents: 0,
  });

function reference(name: string): string {
  const value = process.env[name]?.trim() ?? "";

  return value.length <= 500 ? value : "";
}

function commissionerId(): string {
  return reference("HISTORICAL_COMMISSIONER_ID");
}

function awardReference(): string {
  return reference(
    "ANNUAL_AWARD_AUTHORIZATION_REFERENCE"
  );
}

function documentaryReference(): string {
  return reference(
    "HISTORICAL_FINALE_AUTHORIZATION_REFERENCE"
  );
}

function archiveReference(): string {
  return reference(
    "SEASON_ARCHIVE_AUTHORIZATION_REFERENCE"
  );
}

export function getApprovedFinalePublicationReadiness() {
  const access =
    getHistoricalAccessPolicy();

  const commonReady =
    APPROVED_FINALE_PUBLICATION_POLICY
      .productionPublicationVerified &&
    APPROVED_FINALE_PUBLICATION_POLICY
      .automaticPublicationEnabled &&
    process.env.FINALE_APPROVED_PUBLICATION ===
      "enabled" &&
    access.historicalRecordStorageAllowed &&
    access.historicalRecordPublicationAllowed &&
    !!commissionerId() &&
    !!process.env.COMMISSIONER_EMAIL?.trim();

  return {
    policy:
      APPROVED_FINALE_PUBLICATION_POLICY,

    awardsEnabled:
      commonReady &&
      !!awardReference() &&
      process.env.ANNUAL_AWARD_PUBLICATION ===
        "enabled",

    documentariesEnabled:
      commonReady &&
      access.documentaryProductionAllowed &&
      access.documentaryPublicationAllowed &&
      !!documentaryReference() &&
      !!awardReference() &&
      !!archiveReference() &&
      process.env.SEASON_VIDEO_PUBLICATION ===
        "enabled",

    historicalNewsletterBackfillEnabled: false,

    automaticApprovalEnabled: false,

    publicStorageEnabled: false,

    amountSpentCents: 0,
  };
}

type ApprovalTask = {
  task_key: string;
  season: number;
  category: "annual-awards" | "season-video";
  revision: string;
  approved_by: string;
};

function validTask(
  value: unknown,
  category: ApprovalTask["category"]
): value is ApprovalTask {
  if (!value || typeof value !== "object") {
    return false;
  }

  const task = value as ApprovalTask;

  return (
    task.category === category &&
    Number.isInteger(task.season) &&
    task.season >= 2020 &&
    task.season <= 2100 &&
    typeof task.task_key === "string" &&
    /^[a-f0-9]{64}$/.test(task.task_key) &&
    typeof task.revision === "string" &&
    /^[a-f0-9]{64}$/.test(task.revision) &&
    task.approved_by === commissionerId()
  );
}

function createDatabaseClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return null;
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function findApprovedTasks(
  client: SupabaseClient,
  category: ApprovalTask["category"]
) {
  const { data, error } = await client
    .from("commissioner_approval_tasks")
    .select(
      "task_key,season,category,revision,approved_by"
    )
    .eq("category", category)
    .eq("status", "approved")
    .eq("verified", true)
    .eq("approved_by", commissionerId())
    .is("week", null)
    .lte("approved_at", new Date().toISOString())
    .order("season", { ascending: true })
    .order("ready_at", { ascending: false })
    .limit(25);

  if (error || !Array.isArray(data)) {
    throw new Error(
      "Unable to read approved finale tasks."
    );
  }

  return data.filter(
    (value): value is ApprovalTask =>
      validTask(value, category)
  );
}

export async function publishApprovedAnnualAwardEdition(
  client: SupabaseClient,
  task: ApprovalTask
) {
  if (
    !getApprovedFinalePublicationReadiness()
      .awardsEnabled
  ) {
    return "blocked";
  }

  if (!validTask(task, "annual-awards")) {
    return "invalid";
  }

  try {
    const { data, error } = await client
      .from("annual_award_editions")
      .select("*")
      .eq("season", task.season)
      .eq("approval_revision", task.revision)
      .eq("approval_task_key", task.task_key)
      .eq("authorization_reference", awardReference())
      .eq("approved_by", commissionerId())
      .eq("source", "yahoo")
      .eq("status", "approved")
      .maybeSingle();

    if (error || !data) {
      return "unavailable";
    }

    const review =
      data.review_payload as AnnualAwardReview;

    if (
      !review ||
      review.season !== task.season ||
      review.revision !== data.revision ||
      review.approvedBy !== commissionerId() ||
      review.status !== "approved" ||
      Date.parse(review.approvedAt ?? "") !==
        Date.parse(data.approved_at ?? "") ||
      data.season_complete !== true ||
      data.historical_coverage_verified !== true
    ) {
      return "verification-required";
    }

    const publication =
      prepareAuthorizedAnnualPublication({
        season: task.season,
        seasonComplete: true,
        historicalCoverageVerified: true,
        review,
        documentary: null,
        asset: null,
      });

    if (
      !publication.awardsReady ||
      !publication.awardEdition
    ) {
      return "verification-required";
    }

    const result = await client.rpc(
      "publish_registered_annual_awards",
      {
        p_season: task.season,

        p_approval_revision:
          task.revision,

        p_commissioner_id:
          commissionerId(),

        p_authorization_reference:
          awardReference(),
      }
    );

    if (result.error) {
      return "reconciliation-required";
    }

    return typeof result.data === "string"
      ? result.data
      : "reconciliation-required";

  } catch {
    return "reconciliation-required";
  }
}

type ApprovedVideo = {
  season: number;
  revision: number;
  sourceFingerprint: string;
  videoFingerprint: string;
  approvalRevision: string;
  storagePath: string;
  byteLength: number;
  durationSeconds: number;
  status: string;
  approvedAt: string;
};

function validApprovedVideo(
  value: unknown,
  task: ApprovalTask
): value is ApprovedVideo {
  if (!value || typeof value !== "object") {
    return false;
  }

  const video = value as ApprovedVideo;

  try {
    return (
      video.season === task.season &&
      video.status === "approved" &&
      video.approvalRevision === task.revision &&
      Number.isSafeInteger(video.revision) &&
      video.revision >= 1 &&
      /^[a-f0-9]{64}$/.test(
        video.sourceFingerprint
      ) &&
      /^[a-f0-9]{64}$/.test(
        video.videoFingerprint
      ) &&
      Number.isSafeInteger(video.byteLength) &&
      video.byteLength > 0 &&
      video.byteLength <=
        DOCUMENTARY_STORAGE_POLICY.maximumFileBytes &&
      Number.isFinite(video.durationSeconds) &&
      video.durationSeconds >= 115 &&
      video.durationSeconds <= 125 &&
      Number.isFinite(Date.parse(video.approvedAt)) &&
      Date.parse(video.approvedAt) <= Date.now() &&
      video.storagePath === getDocumentaryObjectPath(
        video.season,
        video.revision,
        video.videoFingerprint
      )
    );
  } catch {
    return false;
  }
}

export async function publishApprovedSeasonDocumentary(
  client: SupabaseClient,
  task: ApprovalTask
) {
  if (
    !getApprovedFinalePublicationReadiness()
      .documentariesEnabled
  ) {
    return "blocked";
  }

  if (!validTask(task, "season-video")) {
    return "invalid";
  }

  try {
    const result = await client.rpc(
      "get_documentary_final_review",
      {
        p_season: task.season,

        p_approval_revision:
          task.revision,

        p_authorization_reference:
          documentaryReference(),
      }
    );

    if (
      result.error ||
      !validApprovedVideo(result.data, task)
    ) {
      return "verification-required";
    }

    const video = result.data;

    const bucketName =
      DOCUMENTARY_STORAGE_POLICY.bucket;

    const bucket =
      await client.storage.getBucket(bucketName);

    if (
      bucket.error ||
      !bucket.data ||
      bucket.data.public !== false
    ) {
      return "private-bucket-required";
    }

    // Re-read the exact stored and approved video.
    // Never substitute or regenerate a video here.

    const stored = await client.storage
      .from(bucketName)
      .download(video.storagePath);

    if (
      stored.error ||
      !stored.data ||
      stored.data.size !== video.byteLength
    ) {
      return "storage-verification-required";
    }

    const fingerprint =
      createHash("sha256")
        .update(
          Buffer.from(
            await stored.data.arrayBuffer()
          )
        )
        .digest("hex");

    if (
      fingerprint !== video.videoFingerprint
    ) {
      return "storage-fingerprint-mismatch";
    }

    const bucketAfter =
      await client.storage.getBucket(bucketName);

    if (
      bucketAfter.error ||
      bucketAfter.data?.public !== false
    ) {
      return "private-bucket-required";
    }

    if (
      !getApprovedFinalePublicationReadiness()
        .documentariesEnabled
    ) {
      return "blocked";
    }

    const publication = await client.rpc(
      "publish_registered_season_documentary",
      {
        p_season: video.season,

        p_approval_revision:
          task.revision,

        p_video_fingerprint:
          fingerprint,

        p_commissioner_id:
          commissionerId(),

        p_authorization_reference:
          documentaryReference(),

        p_award_authorization_reference:
          awardReference(),

        p_archive_authorization_reference:
          archiveReference(),
      }
    );

    if (publication.error) {
      return "reconciliation-required";
    }

    return typeof publication.data === "string"
      ? publication.data
      : "reconciliation-required";

  } catch {
    return "reconciliation-required";
  }
}

export async function processApprovedFinalePublications() {
  const readiness =
    getApprovedFinalePublicationReadiness();

  const result = {
    status: "blocked",
    awardPublicationStatus: "not-attempted",
    documentaryPublicationStatus: "not-attempted",

    awardsPublished: 0,
    documentariesPublished: 0,

    historicalNewsletterJobs: 0,
    yahooRequests: 0,
    aiRequests: 0,
    renderingRequests: 0,
    emailsSent: 0,
    amountSpentCents: 0,

    publicStorageEnabled: false,
    automaticApprovalPerformed: false,
  };

  if (
    !readiness.awardsEnabled &&
    !readiness.documentariesEnabled
  ) {
    return result;
  }

  const client =
    createDatabaseClient();

  if (!client) {
    return {
      ...result,
      status: "database-unavailable",
    };
  }

  try {
    result.status = "processed";

    if (readiness.awardsEnabled) {
      const tasks = await findApprovedTasks(
        client,
        "annual-awards"
      );

      result.awardPublicationStatus =
        tasks.length === 0
          ? "no-approved-editions"
          : "no-eligible-editions";

      for (const task of tasks) {
        const status =
          await publishApprovedAnnualAwardEdition(
            client,
            task
          );

        result.awardPublicationStatus = status;

        if (status === "published") {
          result.awardsPublished = 1;
          break;
        }

        if (
          status === "reconciliation-required"
        ) {
          return {
            ...result,
            status,
          };
        }
      }
    }

    if (readiness.documentariesEnabled) {
      const tasks = await findApprovedTasks(
        client,
        "season-video"
      );

      result.documentaryPublicationStatus =
        tasks.length === 0
          ? "no-approved-documentaries"
          : "not-attempted";

      // At most one private video download per run.

      const task = tasks[0];

      if (task) {
        const status =
          await publishApprovedSeasonDocumentary(
            client,
            task
          );

        result.documentaryPublicationStatus =
          status;

        if (status === "published") {
          result.documentariesPublished = 1;
        }

        if (
          status === "reconciliation-required"
        ) {
          result.status = status;
        }
      }
    }

    return result;

  } catch {
    return {
      ...result,
      status: "reconciliation-required",
    };
  }
}