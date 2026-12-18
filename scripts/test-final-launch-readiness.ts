import assert from "node:assert/strict";

import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";

import {
  execFileSync,
} from "node:child_process";

import {
  NextRequest,
} from "next/server";

import {
  getFinalProductionAudit,
} from "../lib/final-production-audit";

import {
  getPreproductionIntegrationAudit,
} from "../lib/preproduction-integration-audit";

import {
  inspectProductionConfiguration,
  PRODUCTION_PREFLIGHT_MIGRATIONS,
} from "../lib/production-configuration-readiness";

import {
  buildCommissionerActivationOverview,
} from "../lib/commissioner-activation-overview";

import {
  NEWSLETTER_FORWARD_ONLY_POLICY,
} from "../lib/newsletter-forward-only";

import {
  NEWSLETTER_GENERATION_PIPELINE_POLICY,
} from "../lib/newsletter-generation-pipeline";

import {
  NEWSLETTER_CRON_POLICY,
} from "../lib/newsletter-cron-coordinator";

import {
  DOCUMENTARY_PRODUCTION_WORKER_POLICY,
} from "../lib/documentary-production-worker";

type CheckResult = {
  name: string;
  passed: boolean;
};

type CronHandler = (
  request: NextRequest
) => Response | Promise<Response>;

type CronDefinition = {
  path: string;
  schedule: string;
  load: () => Promise<{
    GET: CronHandler;
  }>;
};

const CRON_DEFINITIONS: CronDefinition[] = [
  {
    path: "/api/cron/weekly-update",
    schedule: "0 16 * * 3",

    load: () =>
      import(
        "../app/api/cron/weekly-update/route"
      ),
  },

  {
    path: "/api/cron/blti-refresh",
    schedule: "0 17 * * 3",

    load: () =>
      import(
        "../app/api/cron/blti-refresh/route"
      ),
  },

  {
    path: "/api/cron/season-finale",
    schedule: "0 18 * * 3",

    load: () =>
      import(
        "../app/api/cron/season-finale/route"
      ),
  },

  {
    path: "/api/cron/historical-refresh",
    schedule: "0 11 * * *",

    load: () =>
      import(
        "../app/api/cron/historical-refresh/route"
      ),
  },

  {
    path: "/api/cron/blti-player-catalog",
    schedule: "0 12 * * *",

    load: () =>
      import(
        "../app/api/cron/blti-player-catalog/route"
      ),
  },

  {
    path: "/api/cron/blti-nfl-performance",
    schedule: "0 13 * * *",

    load: () =>
      import(
        "../app/api/cron/blti-nfl-performance/route"
      ),
  },

  {
    path: "/api/cron/blti-valuations",
    schedule: "0 14 * * *",

    load: () =>
      import(
        "../app/api/cron/blti-valuations/route"
      ),
  },

  {
    path: "/api/cron/commissioner-maintenance",
    schedule: "0 15 * * *",

    load: () =>
      import(
        "../app/api/cron/commissioner-maintenance/route"
      ),
  },
];

const CI_SECRET =
  "isolated-final-launch-verification-secret";

const results: CheckResult[] = [];

const originalFetch =
  globalThis.fetch;

let externalFetchAttempts = 0;

function assertIsolatedEnvironment() {
  assert.equal(
    process.env.GITHUB_ACTIONS,
    "true",

    "Final verification runs only in GitHub Actions."
  );

  assert.equal(
    process.env.RELEASE_VERIFICATION_MODE,
    "isolated"
  );

  assert.equal(
    process.env.CRON_SECRET,
    CI_SECRET
  );

  assert.equal(
    process.env.BLTI_INDEPENDENT_CRONS,
    "disabled"
  );

  const forbiddenCredentials = [
    "YAHOO_CLIENT_ID",
    "YAHOO_CLIENT_SECRET",
    "TOKEN_ENCRYPTION_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "RESEND_API_KEY",
    "OPENAI_API_KEY",
  ];

  for (const name of forbiddenCredentials) {
    assert.ok(
      !process.env[name],
      `Unexpected credential: ${name}`
    );
  }
}

async function check(
  name: string,
  action: () => void | Promise<void>
) {
  try {
    await action();

    results.push({
      name,
      passed: true,
    });

    console.log(`PASS: ${name}`);

  } catch (error) {
    results.push({
      name,
      passed: false,
    });

    console.error(`FAIL: ${name}`);

    if (error instanceof Error) {
      console.error(error.message);
    }
  }
}

function request(
  path: string,
  authorization?: string
) {
  const headers = new Headers();

  if (authorization !== undefined) {
    headers.set(
      "Authorization",
      authorization
    );
  }

  return new NextRequest(
    `https://rehearsal.invalid${path}`,
    {
      method: "GET",
      headers,
    }
  );
}

async function verifyCronProtection(
  definition: CronDefinition
) {
  const handler =
    (await definition.load()).GET;

  assert.equal(
    typeof handler,
    "function"
  );

  const attempts = [
    undefined,

    "Bearer invalid",

    `Bearer ${"x".repeat(
      CI_SECRET.length
    )}`,

    `Basic ${CI_SECRET}`,
  ];

  for (const authorization of attempts) {
    const response =
      await handler(
        request(
          definition.path,
          authorization
        )
      );

    assert.equal(
      response.status,
      401,

      `${definition.path} accepted an unauthorized request.`
    );

    assert.ok(
      response.headers
        .get("Cache-Control")
        ?.includes("no-store"),

      `${definition.path} lacks no-store protection.`
    );
  }

  const previous =
    process.env.CRON_SECRET;

  try {
    delete process.env.CRON_SECRET;

    const response =
      await handler(
        request(
          definition.path,
          `Bearer ${CI_SECRET}`
        )
      );

    assert.equal(
      response.status,
      401,

      `${definition.path} failed open without configuration.`
    );

  } finally {
    if (previous === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = previous;
    }
  }
}

async function verifyPausedIndependentCron(
  definition: CronDefinition
) {
  const handler =
    (await definition.load()).GET;

  const response =
    await handler(
      request(
        definition.path,
        `Bearer ${CI_SECRET}`
      )
    );

  assert.equal(
    response.status,
    200
  );

  const report =
    await response.json();

  assert.equal(
    report.executionEnabled,
    false
  );

  assert.equal(
    report.executionAttempted,
    false
  );

  assert.equal(
    report.databaseWrites,
    0
  );

  assert.equal(
    report.providerRequests,
    0
  );

  assert.equal(
    report.yahooRequests,
    0
  );

  assert.equal(
    report.officialRulingsEnabled,
    false
  );

  assert.equal(
    report.previousSnapshotPreserved,
    true
  );
}

async function main() {
  assertIsolatedEnvironment();

  globalThis.fetch = async () => {
    externalFetchAttempts++;

    throw new Error(
      "External fetch prohibited during final rehearsal."
    );
  };

  const commit = execFileSync(
    "git",
    ["rev-parse", "HEAD"],
    {
      encoding: "utf8",
    }
  ).trim();

  const audit =
    getFinalProductionAudit();

  const integration =
    getPreproductionIntegrationAudit();

  const configuration =
    inspectProductionConfiguration(
      process.env
    );

  const overview =
    buildCommissionerActivationOverview(
      audit,
      configuration
    );

  await check(
    "Release report matches checked-out commit",
    () => {
      assert.match(
        commit,
        /^[a-f0-9]{40}$/
      );

      assert.equal(
        commit,
        process.env.GITHUB_SHA
      );
    }
  );

  await check(
    "All 49 production requirements remain accounted for",
    () => {
      assert.equal(
        audit.totalRequirements,
        49
      );

      assert.equal(
        audit.verifiedRequirements,
        0
      );

      assert.equal(
        audit.pendingRequirements,
        49
      );

      const ids =
        audit.groups.flatMap(
          group =>
            group.requirements.map(
              requirement => requirement.id
            )
        );

      assert.equal(
        new Set(ids).size,
        ids.length
      );
    }
  );

  await check(
    "Master authorization safeguards remain intact",
    () => {
      assert.equal(
        audit.allRestrictionsIntact,
        true
      );

      assert.equal(
        audit.productionActivationAllowed,
        false
      );

      assert.equal(
        audit.fullProductionReady,
        false
      );

      assert.equal(
        audit.automaticSpendingAllowed,
        false
      );
    }
  );

  await check(
    "Integrated system restrictions remain intact",
    () => {
      assert.equal(
        integration.restrictionsIntact,
        true
      );

      assert.equal(
        integration
          .productionVerifiedIntegrationGroups,

        0
      );

      assert.equal(
        integration.productionActivationAllowed,
        false
      );

      assert.equal(
        integration.automaticSpendingAllowed,
        false
      );
    }
  );

  await check(
    "Production configuration cannot authorize activation",
    () => {
      assert.equal(
        configuration.preproductionSwitchesSafe,
        true
      );

      assert.equal(
        configuration.authorization
          .yahooAmendmentVerified,

        false
      );

      assert.equal(
        configuration.authorization
          .commissionerApprovalRequired,

        true
      );

      assert.equal(
        configuration.productionActivationAllowed,
        false
      );

      assert.equal(
        overview.pendingRequirements,
        audit.pendingRequirements
      );
    }
  );

  await check(
    "Required migration files are present",
    () => {
      assert.equal(
        PRODUCTION_PREFLIGHT_MIGRATIONS.length,
        23
      );

      for (
        const file of PRODUCTION_PREFLIGHT_MIGRATIONS
      ) {
        assert.ok(
          existsSync(file),

          `Missing migration: ${file}`
        );

        assert.ok(
          readFileSync(file, "utf8")
            .trim().length > 0,

          `Empty migration: ${file}`
        );
      }

      assert.equal(
        configuration.database
          .expectedSecurityChecks,

        64
      );

      assert.equal(
        configuration.database
          .databaseSchemaVerified,

        false
      );
    }
  );

  await check(
    "All eight scheduled routes have correct schedules",
    () => {
      const vercel = JSON.parse(
        readFileSync(
          "vercel.json",
          "utf8"
        )
      ) as {
        crons: {
          path: string;
          schedule: string;
        }[];
      };

      assert.equal(
        vercel.crons.length,
        CRON_DEFINITIONS.length
      );

      assert.equal(
        new Set(
          vercel.crons.map(
            cron => cron.path
          )
        ).size,

        vercel.crons.length
      );

      for (
        const expected of CRON_DEFINITIONS
      ) {
        const actual =
          vercel.crons.find(
            cron =>
              cron.path === expected.path
          );

        assert.ok(actual);

        assert.equal(
          actual.schedule,
          expected.schedule
        );
      }
    }
  );

  for (
    const definition of CRON_DEFINITIONS
  ) {
    await check(
      `Authorization protection: ${definition.path}`,

      () =>
        verifyCronProtection(
          definition
        )
    );
  }

  for (
    const definition of CRON_DEFINITIONS.filter(
      item =>
        [
          "/api/cron/blti-player-catalog",
          "/api/cron/blti-nfl-performance",
          "/api/cron/blti-valuations",
        ].includes(item.path)
    )
  ) {
    await check(
      `Paused execution: ${definition.path}`,

      () =>
        verifyPausedIndependentCron(
          definition
        )
    );
  }

  await check(
    "Forward-only newsletter protections remain permanent",
    () => {
      assert.equal(
        NEWSLETTER_FORWARD_ONLY_POLICY
          .historicalBackfillEnabled,

        false
      );

      assert.equal(
        NEWSLETTER_FORWARD_ONLY_POLICY
          .missedEditionBackfillEnabled,

        false
      );

      assert.equal(
        NEWSLETTER_GENERATION_PIPELINE_POLICY
          .overwriteExistingEditions,

        false
      );

      assert.equal(
        NEWSLETTER_CRON_POLICY
          .automaticPublicationWithoutApproval,

        false
      );

      assert.equal(
        NEWSLETTER_CRON_POLICY
          .commissionerApprovalRequired,

        true
      );

      assert.equal(
        NEWSLETTER_GENERATION_PIPELINE_POLICY
          .trustedSourceIntegrationVerified,

        false
      );

      assert.equal(
        NEWSLETTER_CRON_POLICY
          .productionExecutionVerified,

        false
      );
    }
  );

  await check(
    "Documentary execution cannot bypass final review",
    () => {
      const policy =
        DOCUMENTARY_PRODUCTION_WORKER_POLICY;

      assert.equal(
        policy.automaticExecutionEnabled,
        false
      );

      assert.equal(
        policy.automaticApprovalEnabled,
        false
      );

      assert.equal(
        policy.automaticPublicationEnabled,
        false
      );

      assert.equal(
        policy.commissionerFinalApprovalRequired,
        true
      );

      assert.equal(
        policy.maximumAutomaticSpendingCents,
        0
      );
    }
  );

  await check(
    "Audit engines report no external operations",
    () => {
      for (const value of [
        ...Object.values(
          audit.auditOperations
        ),

        ...Object.values(
          integration.auditOperations
        ),

        ...Object.values(
          configuration.operations
        ),
      ]) {
        assert.equal(value, 0);
      }

      assert.equal(
        externalFetchAttempts,
        0
      );
    }
  );

  const passed =
    results.filter(
      result => result.passed
    ).length;

  const failed =
    results.length - passed;

  const report = {
    version: "1.0.0",

    mode:
      "isolated-final-launch-verification",

    commit,

    generatedAt:
      new Date().toISOString(),

    preproductionChecksPassed:
      failed === 0,

    productionActivationAllowed: false,

    productionEnvironmentVerified: false,

    yahooAmendmentVerified: false,

    historicalNewsletterBackfillEnabled:
      false,

    commissionerApprovalRequired: true,

    checks: {
      total: results.length,
      passed,
      failed,
      results,
    },

    requiredProductionVerifications: {
      total: audit.totalRequirements,
      verified: audit.verifiedRequirements,
      pending: audit.pendingRequirements,
      groups: audit.groups,
    },

    integrationStatus: {
      total:
        integration.totalIntegrationGroups,

      implemented:
        integration.implementedIntegrationGroups,

      productionVerified:
        integration
          .productionVerifiedIntegrationGroups,

      checks:
        integration.checks,
    },

    configuration: {
      requiredSettingNames:
        configuration.groups.flatMap(
          group =>
            group.fields.map(
              field => field.name
            )
        ),

      productionDatabaseVerified: false,

      migrationChecklist:
        PRODUCTION_PREFLIGHT_MIGRATIONS,

      expectedSecurityChecks:
        configuration.database
          .expectedSecurityChecks,
    },

    cronSchedules:
      CRON_DEFINITIONS.map(
        definition => ({
          path: definition.path,
          schedule: definition.schedule,
        })
      ),

    outstandingActivationRequirements:
      integration
        .outstandingActivationRequirements,

    externalFetchAttempts,
  };

  const folder =
    "final-launch-verification-artifacts";

  mkdirSync(folder, {
    recursive: true,
  });

  writeFileSync(
    `${folder}/release-readiness.json`,

    JSON.stringify(
      report,
      null,
      2
    ),

    "utf8"
  );

  const summary = [
    "# The Boys League HQ",
    "",
    "## Final Launch Readiness Verification",
    "",
    `Commit: ${commit}`,
    "",
    `Offline checks passed: ${passed}/${results.length}`,
    "",
    `Production requirements pending: ${audit.pendingRequirements}`,
    "",
    "### Release decision",
    "",
    "Production activation remains blocked.",
    "",
    "Offline verification is not evidence of live provider authorization.",
    "",
    "### Outstanding production requirements",
    "",
    ...audit.groups.flatMap(group => [
      `#### ${group.title}`,
      "",
      ...group.requirements.map(
        requirement =>
          `- [ ] ${requirement.title}: ${requirement.description}`
      ),
      "",
    ]),
  ].join("\n");

  writeFileSync(
    `${folder}/release-readiness.md`,
    summary,
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        commit,
        passed,
        failed,

        productionRequirementsPending:
          audit.pendingRequirements,

        productionActivationAllowed: false,
        externalFetchAttempts,
      },

      null,
      2
    )
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch(error => {
    console.error(
      error instanceof Error
        ? error.message
        : "Final launch verification failed."
    );

    process.exitCode = 1;
  })
  .finally(() => {
    globalThis.fetch = originalFetch;
  });