import assert from "node:assert/strict";

import {
  existsSync,
  readFileSync,
} from "node:fs";

import {
  inspectProductionConfiguration,
} from "../lib/production-configuration-readiness";

import {
  buildCommissionerActivationOverview,
  activationSystemStatusLabel,
} from "../lib/commissioner-activation-overview";

const audit = {
  allRestrictionsIntact: true,

  pendingRequirements: 20,

  groups: [
    {
      id: "authorization",
      totalRequirements: 6,
      verifiedRequirements: 0,
    },
    {
      id: "historical",
      totalRequirements: 8,
      verifiedRequirements: 0,
    },
  ],
};

const empty =
  inspectProductionConfiguration({});

const missing =
  buildCommissionerActivationOverview(
    audit,
    empty
  );

assert.equal(
  missing.status,
  "activation-blocked"
);

assert.equal(
  missing.nextAction.id,
  "core-configuration"
);

assert.equal(
  missing.systems.length,
  9
);

assert.equal(
  missing.pendingRequirements,
  audit.pendingRequirements
);

console.log(
  "PASS: Missing configuration correctly prioritized"
);

const coreEnvironment = {

  NEXT_PUBLIC_SUPABASE_URL:
    "https://fictional.supabase.co",

  NEXT_PUBLIC_SUPABASE_ANON_KEY:
    "fictional-anonymous-key",

  SUPABASE_SERVICE_ROLE_KEY:
    "fictional-private-service-role-key",

  COMMISSIONER_EMAIL:
    "commissioner@example.invalid",

  CRON_SECRET:
    "fictional-cron-secret",

  YAHOO_CLIENT_ID:
    "fictional-yahoo-client",

  YAHOO_CLIENT_SECRET:
    "fictional-yahoo-secret",

  YAHOO_REDIRECT_URI:
    "https://example.invalid/api/yahoo/callback",

  TOKEN_ENCRYPTION_KEY:
    "ab".repeat(32),

  BLTI_INDEPENDENT_CRONS:
    "enabled",
};

const configured =
  inspectProductionConfiguration(
    coreEnvironment
  );

const awaitingYahoo =
  buildCommissionerActivationOverview(
    audit,
    configured
  );

assert.equal(
  awaitingYahoo.nextAction.id,
  "yahoo-authorization"
);

assert.equal(
  awaitingYahoo.releaseControls
    .authorizationVerified,
  false
);

assert.equal(
  awaitingYahoo.releaseControls
    .productionActivationAllowed,
  false
);

for (const id of [
  "yahoo",
  "historical",
  "newsletter",
  "trade",
  "finale",
]) {

  assert.equal(
    awaitingYahoo.systems.find(
      system => system.id === id
    )?.status,

    "awaiting-authorization"
  );
}

console.log(
  "PASS: OAuth credentials do not establish authorization"
);

const unsafeConfiguration =
  inspectProductionConfiguration({
    ...coreEnvironment,

    NEWSLETTER_WEEKLY_EXECUTION:
      "enabled",
  });

const unsafe =
  buildCommissionerActivationOverview(
    audit,
    unsafeConfiguration
  );

assert.equal(
  unsafe.status,
  "policy-review-required"
);

assert.equal(
  unsafe.nextAction.id,
  "configuration-review"
);

assert.equal(
  unsafe.releaseControls
    .productionActivationAllowed,
  false
);

console.log(
  "PASS: Premature production switches take priority"
);

const invalidIndependent =
  buildCommissionerActivationOverview(
    audit,

    inspectProductionConfiguration({
      ...coreEnvironment,

      BLTI_INDEPENDENT_CRONS:
        "invalid-configuration",
    })
  );

assert.equal(
  invalidIndependent.nextAction.id,
  "configuration-review"
);

console.log(
  "PASS: Invalid independent automation settings detected"
);

const restrictionFailure =
  buildCommissionerActivationOverview(
    {
      ...audit,
      allRestrictionsIntact: false,
    },
    configured
  );

assert.equal(
  restrictionFailure.status,
  "policy-review-required"
);

assert.equal(
  restrictionFailure.nextAction.id,
  "configuration-review"
);

console.log(
  "PASS: Failed policy safeguards cannot be ignored"
);

for (
  const report
  of [
    missing,
    awaitingYahoo,
    unsafe,
    invalidIndependent,
    restrictionFailure,
  ]
) {

  assert.equal(
    report.releaseControls
      .commissionerApprovalRequired,
    true
  );

  assert.equal(
    report.releaseControls
      .releaseApproved,
    false
  );

  assert.equal(
    report.releaseControls
      .automaticActivationEnabled,
    false
  );

  assert.equal(
    report.releaseControls
      .productionActivationAllowed,
    false
  );

  assert.equal(
    report.releaseControls
      .automaticPublicationAllowed,
    false
  );

  assert.equal(
    report.releaseControls
      .automaticSpendingAllowed,
    false
  );

  assert.equal(
    report.releaseControls
      .historicalNewsletterBackfillEnabled,
    false
  );

  assert.ok(
    Object.values(
      report.operations
    ).every(
      value => value === 0
    )
  );

  assert.equal(
    new Set(
      report.systems.map(
        system => system.id
      )
    ).size,
    report.systems.length
  );

  const json =
    JSON.stringify(report);

  for (
    const value
    of Object.values(coreEnvironment)
  ) {
    if (
      value.startsWith("fictional-") ||
      value ===
        "commissioner@example.invalid" ||
      value === "ab".repeat(32)
    ) {
      assert.equal(
        json.includes(value),
        false
      );
    }
  }
}

console.log(
  "PASS: Release safeguards, redaction and zero execution preserved"
);

function verifyPage(href: string) {

  const pathname =
    href.split("#")[0];

  assert.ok(
    pathname.startsWith("/")
  );

  const path =
    `app${pathname}/page.tsx`;

  assert.ok(
    existsSync(path),
    `Missing destination: ${href}`
  );
}

for (
  const system
  of awaitingYahoo.systems
) {
  verifyPage(system.href);

  assert.ok(
    activationSystemStatusLabel(
      system.status
    ).length > 0
  );
}

for (
  const report
  of [
    missing,
    awaitingYahoo,
    unsafe,
  ]
) {
  verifyPage(report.nextAction.href);
}

console.log(
  "PASS: Activation destinations resolve to existing pages"
);

const pageSource =
  readFileSync(
    "app/commissioner/production-audit/page.tsx",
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
    "<ActivationOverview report={overview} />"
  )
);

assert.ok(
  pageSource.includes(
    "ACTIVATION CHECKLIST"
  )
);

assert.ok(
  pageSource.includes(
    "Authorization & Safety Controls"
  )
);

assert.ok(
  pageSource.includes(
    "Technical Audit & Limitations"
  )
);

const componentSource =
  readFileSync(
    "app/commissioner/production-audit/activation-overview.tsx",
    "utf8"
  );

assert.ok(
  !componentSource.includes(
    '"use client"'
  )
);

assert.ok(
  !componentSource.includes("fetch(")
);

assert.ok(
  !componentSource.includes("<form")
);

assert.ok(
  !componentSource.includes("process.env")
);

console.log(
  "PASS: Commissioner authentication and existing sections preserved"
);

const dashboardSource =
  readFileSync(
    "lib/commissioner-dashboard.ts",
    "utf8"
  );

assert.ok(
  dashboardSource.includes(
    'href: "/commissioner/production-audit"'
  )
);

console.log(
  "PASS: Existing Commissioner HQ activation navigation retained"
);

console.log(
  "SUCCESS: Commissioner activation integration verified"
);