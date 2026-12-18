import assert from "node:assert/strict";

import {
  existsSync,
  readFileSync,
} from "node:fs";

import {
  inspectProductionConfiguration,
  PRODUCTION_CONFIGURATION_GROUPS,
  PRODUCTION_ACTIVATION_SWITCHES,
  PRODUCTION_PREFLIGHT_MIGRATIONS,
} from "../lib/production-configuration-readiness";

type TestEnvironment = Record<
  string,
  string | undefined
>;

const empty =
  inspectProductionConfiguration({});

assert.equal(
  empty.configuredFields,
  0
);

assert.equal(
  empty.configurationComplete,
  false
);

assert.equal(
  empty.status,
  "configuration-incomplete"
);

assert.equal(
  empty.preproductionSwitchesSafe,
  true
);

assert.equal(
  empty.productionActivationAllowed,
  false
);

assert.equal(
  empty.authorization
    .historicalNewsletterBackfillEnabled,
  false
);

console.log(
  "PASS: Missing configuration remains blocked"
);

const fixture: TestEnvironment = {};

const fictionalValues = {
  present: "fictional-private-value-for-ci",
  email: "commissioner@example.invalid",
  url: "https://fictional.supabase.co",
  "yahoo-callback":
    "https://example.invalid/api/yahoo/callback",
  "encryption-key": "ab".repeat(32),
  season: "2026",
  week: "17",
  date: "2026-12-23T16:00:00Z",
};

for (
  const group
  of PRODUCTION_CONFIGURATION_GROUPS
) {
  for (const field of group.fields) {
    fixture[field.name] =
      fictionalValues[field.kind];
  }
}

for (
  const item
  of PRODUCTION_ACTIVATION_SWITCHES
) {
  fixture[item.name] =
    item.disabledValue;
}

const complete =
  inspectProductionConfiguration(fixture);

assert.equal(
  complete.configurationComplete,
  true
);

assert.equal(
  complete.configuredFields,
  complete.totalFields
);

assert.equal(
  complete.status,
  "configuration-present"
);

assert.equal(
  complete.preproductionSwitchesSafe,
  true
);

assert.equal(
  complete.productionActivationAllowed,
  false
);

assert.equal(
  complete.automaticPublicationAllowed,
  false
);

assert.equal(
  complete.automaticSpendingAllowed,
  false
);

assert.equal(
  complete.liveProviderHealthChecked,
  false
);

assert.equal(
  complete.database.databaseSchemaVerified,
  false
);

assert.equal(
  complete.authorization.yahooAmendmentVerified,
  false
);

console.log(
  "PASS: Complete configuration does not authorize production"
);

const serialized =
  JSON.stringify(complete);

for (
  const value
  of Object.values(fictionalValues)
) {
  if (
    value.length >= 12 ||
    value === "2026"
  ) {
    assert.equal(
      serialized.includes(value) &&
      value !== "2026",
      false,
      "Private configuration value exposed"
    );
  }
}

assert.equal(
  serialized.includes(
    "commissioner@example.invalid"
  ),
  false
);

assert.equal(
  serialized.includes(
    "fictional-private-value-for-ci"
  ),
  false
);

assert.equal(
  serialized.includes(
    "ab".repeat(32)
  ),
  false
);

console.log(
  "PASS: Configuration values are redacted"
);

const invalid =
  inspectProductionConfiguration({
    ...fixture,

    NEXT_PUBLIC_SUPABASE_URL:
      "http://example.invalid",

    YAHOO_REDIRECT_URI:
      "https://example.invalid/wrong-callback",

    TOKEN_ENCRYPTION_KEY:
      "broken-key",

    COMMISSIONER_EMAIL:
      "not-an-email",

    NEWSLETTER_FIRST_SEASON:
      "2019",

    NEWSLETTER_FIRST_WEEK:
      "25",

    NEWSLETTER_ACTIVATED_AT:
      "not-a-date",
  });

const invalidFields =
  invalid.groups
    .flatMap(group => group.fields)
    .filter(
      field => field.status === "invalid"
    );

assert.equal(
  invalidFields.length,
  7
);

assert.equal(
  invalid.configurationComplete,
  false
);

assert.equal(
  invalid.productionActivationAllowed,
  false
);

console.log(
  "PASS: Invalid configuration formats detected"
);

const unsafe =
  inspectProductionConfiguration({
    ...fixture,

    HISTORICAL_DATABASE_ENABLED:
      "true",

    NEWSLETTER_WEEKLY_EXECUTION:
      "enabled",

    ANNUAL_AWARD_PUBLICATION:
      "enabled",

    DOCUMENTARY_PUBLISHED_PLAYBACK:
      "unexpected-setting",
  });

assert.equal(
  unsafe.switchesRequiringReview,
  4
);

assert.equal(
  unsafe.preproductionSwitchesSafe,
  false
);

assert.equal(
  unsafe.status,
  "configuration-review-required"
);

assert.equal(
  unsafe.productionActivationAllowed,
  false
);

console.log(
  "PASS: Premature activation switches detected"
);

for (
  const value
  of [undefined, "enabled", "disabled", "invalid"]
) {
  const report =
    inspectProductionConfiguration({
      ...fixture,

      BLTI_INDEPENDENT_CRONS: value,
    });

  const expected =
    value === "disabled"
      ? "paused"
      : value === "invalid"
        ? "invalid"
        : "enabled";

  assert.equal(
    report.independentCronStatus,
    expected
  );

  assert.equal(
    report.productionActivationAllowed,
    false
  );
}

console.log(
  "PASS: Independent cron configuration remains separate"
);

const preflightScript =
  readFileSync(
    "scripts/test-production-activation-preflight.sh",
    "utf8"
  );

const migrationBlock =
  preflightScript.match(
    /MIGRATIONS=\(([\s\S]*?)\)/
  )?.[1];

assert.ok(
  migrationBlock,
  "Existing integrated migration sequence not found"
);

const existingMigrationPaths =
  Array.from(
    migrationBlock.matchAll(
      /"([^"]+\.sql)"/g
    ),
    match => match[1]
  );

assert.deepEqual(
  [...PRODUCTION_PREFLIGHT_MIGRATIONS],
  existingMigrationPaths
);

assert.equal(
  new Set(
    PRODUCTION_PREFLIGHT_MIGRATIONS
  ).size,
  PRODUCTION_PREFLIGHT_MIGRATIONS.length
);

for (
  const path
  of PRODUCTION_PREFLIGHT_MIGRATIONS
) {
  assert.ok(
    existsSync(path),
    `Missing migration file: ${path}`
  );
}

assert.equal(
  complete.database.expectedSecurityChecks,
  64
);

assert.ok(
  existsSync(
    complete.database.auditFile
  )
);

for (
  const migration
  of complete.database.migrationChecklist
) {
  assert.equal(
    migration.status,
    "not-verified"
  );
}

console.log(
  "PASS: Migration manifest matches integrated database preflight"
);

const pageSource =
  readFileSync(
    "app/commissioner/production-configuration/page.tsx",
    "utf8"
  );

const authorizationIndex =
  pageSource.indexOf(
    "const user = await commissioner()"
  );

const inspectionIndex =
  pageSource.indexOf(
    "inspectProductionConfiguration("
  );

assert.ok(
  authorizationIndex >= 0
);

assert.ok(
  inspectionIndex > authorizationIndex
);

assert.ok(
  pageSource.includes("if (!user)")
);

assert.ok(
  pageSource.includes(
    'export const dynamic = "force-dynamic"'
  )
);

assert.ok(
  !pageSource.includes("createClient(")
);

assert.ok(
  !pageSource.includes("fetch(")
);

console.log(
  "PASS: Commissioner-only configuration page safeguards"
);

for (
  const report
  of [empty, complete, invalid, unsafe]
) {
  assert.ok(
    Object.values(
      report.operations
    ).every(value => value === 0)
  );

  assert.equal(
    report.authorization
      .commissionerApprovalRequired,
    true
  );

  assert.equal(
    report.authorization
      .historicalNewsletterBackfillEnabled,
    false
  );
}

console.log(
  "PASS: Zero execution and spending behavior"
);

console.log(
  "SUCCESS: Production configuration verification passed"
);