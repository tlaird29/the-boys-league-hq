import { NextResponse } from "next/server";

export type IndependentBltiJob =
  | "player-catalog"
  | "nfl-performance"
  | "valuations";

type CronResult = {
  status: string;
  reason?: string;
};

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

const SUCCESS_STATUSES: Record<
  IndependentBltiJob,
  readonly string[]
> = {
  "player-catalog": [
    "completed",
    "not-due",
    "superseded",
  ],

  "nfl-performance": [
    "completed",
    "not-due",
    "not-replaced",
  ],

  valuations: [
    "completed",
    "not-replaced",
    "not-due",
  ],
};

export function getIndependentCronPolicy() {
  const configured =
    process.env.BLTI_INDEPENDENT_CRONS;

  if (
    configured === undefined ||
    configured === "enabled"
  ) {
    return {
      enabled: true,
      valid: true,
      status: "enabled",
    };
  }

  if (configured === "disabled") {
    return {
      enabled: false,
      valid: true,
      status: "disabled",
    };
  }

  return {
    enabled: false,
    valid: false,
    status: "invalid-configuration",
  };
}

export function classifyIndependentCronResult(
  job: IndependentBltiJob,
  result: CronResult
) {
  if (
    SUCCESS_STATUSES[job].includes(result.status)
  ) {
    return {
      success: true,
      skipped: result.status !== "completed",
      requiresAttention: false,
      httpStatus: 200,
      status: result.status,
    };
  }

  if (
    job !== "player-catalog" &&
    result.status === "unavailable" &&
    result.reason ===
      "No completed regular-season week."
  ) {
    return {
      success: true,
      skipped: true,
      requiresAttention: false,
      httpStatus: 200,
      status: "awaiting-completed-week",
    };
  }

  return {
    success: false,
    skipped: false,
    requiresAttention: true,
    httpStatus: 503,
    status: result.status,
  };
}

export function unauthorizedIndependentCron() {
  return NextResponse.json(
    {
      success: false,
      status: "unauthorized",
    },
    {
      status: 401,
      headers: RESPONSE_HEADERS,
    }
  );
}

export async function runIndependentBltiCron<
  T extends CronResult
>(
  job: IndependentBltiJob,
  execute: () => Promise<T>
) {
  const startedAt = new Date().toISOString();

  const policy = getIndependentCronPolicy();

  if (!policy.enabled) {
    const response = {
      job,
      success: policy.valid,
      status: policy.status,
      skipped: true,
      requiresAttention: !policy.valid,

      executionEnabled: false,
      executionAttempted: false,

      reason: policy.valid
        ? "Independent BLTI cron execution is paused."
        : "Invalid independent BLTI cron configuration.",

      startedAt,
      completedAt: new Date().toISOString(),

      databaseWrites: 0,
      providerRequests: 0,
      yahooRequests: 0,
      emailsSent: 0,

      officialRulingsEnabled: false,
      previousSnapshotPreserved: true,
    };

    if (!policy.valid) {
      console.error(
        "[BLTI_CRON]",
        job,
        policy.status
      );
    } else {
      console.info(
        "[BLTI_CRON]",
        job,
        "disabled"
      );
    }

    return NextResponse.json(
      response,
      {
        status: policy.valid ? 200 : 503,
        headers: RESPONSE_HEADERS,
      }
    );
  }

  try {
    const result = await execute();

    const classification =
      classifyIndependentCronResult(
        job,
        result
      );

    const response = {
      ...result,

      job,

      sourceStatus: result.status,
      status: classification.status,

      success: classification.success,
      skipped: classification.skipped,

      requiresAttention:
        classification.requiresAttention,

      executionEnabled: true,
      executionAttempted: true,

      startedAt,
      completedAt: new Date().toISOString(),

      officialRulingsEnabled: false,
    };

    if (classification.requiresAttention) {
      console.error(
        "[BLTI_CRON]",
        job,
        classification.status
      );
    } else {
      console.info(
        "[BLTI_CRON]",
        job,
        classification.status
      );
    }

    return NextResponse.json(
      response,
      {
        status: classification.httpStatus,
        headers: RESPONSE_HEADERS,
      }
    );

  } catch {
    console.error(
      "[BLTI_CRON]",
      job,
      "unexpected-execution-failure"
    );

    return NextResponse.json(
      {
        job,

        success: false,
        status: "failed",

        skipped: false,
        requiresAttention: true,

        executionEnabled: true,
        executionAttempted: true,

        reason:
          "Independent BLTI execution could not be confirmed.",

        startedAt,
        completedAt: new Date().toISOString(),

        databaseWrites: null,

        officialRulingsEnabled: false,
      },
      {
        status: 503,
        headers: RESPONSE_HEADERS,
      }
    );
  }
}