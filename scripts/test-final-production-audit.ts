import assert from "node:assert/strict";

import {
  existsSync,
  readFileSync,
} from "node:fs";

import {
  ACTIVATION_GROUPS,
  FINAL_PRODUCTION_AUDIT_POLICY,
  getFinalProductionAudit,
} from "../lib/final-production-audit";

import {
  COMMISSIONER_SECTIONS,
  getActiveWebsitePath,
} from "../lib/website-directory";

import {
  getHistoricalAccessPolicy,
} from "../lib/historical-access-policy";

import {
  evaluateProductionReadiness,
} from "../lib/production-readiness";

import {
  assessBltiProductionReadiness,
} from "../lib/blti-production-readiness";

let passed = 0;

function test(
  name: string,
  run: () => void
) {
  run();

  passed++;

  console.log(`PASS: ${name}`);
}

function source(path: string) {
  assert.ok(
    existsSync(path),
    `Missing file: ${path}`
  );

  return readFileSync(
    path,
    "utf8"
  );
}

const audit =
  getFinalProductionAudit(
    new Date(
      "2027-01-20T18:00:00Z"
    )
  );

test("Master audit has six categories", () => {
  assert.equal(
    ACTIVATION_GROUPS.length,
    6
  );
});

test("Activation requirement IDs are unique", () => {
  const ids =
    ACTIVATION_GROUPS.flatMap(
      group =>
        group.requirements.map(
          requirement =>
            requirement.id
        )
    );

  assert.equal(
    new Set(ids).size,
    ids.length
  );

  assert.equal(
    ids.length,
    audit.totalRequirements
  );
});

test("Master audit includes 49 requirements", () => {
  assert.equal(
    audit.totalRequirements,
    49
  );
});

test("Every activation requirement is meaningful", () => {
  for (const group of ACTIVATION_GROUPS) {
    assert.ok(
      group.title.trim().length > 0
    );

    assert.ok(
      group.requirements.length > 0
    );

    for (const requirement of group.requirements) {
      assert.ok(
        requirement.id.trim().length > 0
      );

      assert.ok(
        requirement.title.trim().length > 0
      );

      assert.ok(
        requirement.description.length >= 20
      );
    }
  }
});

test("Live evidence is not fabricated", () => {
  assert.equal(
    audit.verifiedRequirements,
    0
  );

  assert.equal(
    audit.pendingRequirements,
    audit.totalRequirements
  );

  for (const group of audit.groups) {
    assert.equal(
      group.verifiedRequirements,
      0
    );

    for (const requirement of group.requirements) {
      assert.equal(
        requirement.verified,
        false
      );

      assert.equal(
        requirement.status,
        "pending-verification"
      );
    }
  }
});

test("Historical authorization remains restricted", () => {
  const policy =
    getHistoricalAccessPolicy();

  assert.equal(
    policy.mode,
    "fictional-only"
  );

  assert.equal(
    policy.automaticHistoricalImportAllowed,
    false
  );

  assert.equal(
    policy.automaticNewsletterAllowed,
    false
  );

  assert.equal(
    policy.documentaryProductionAllowed,
    false
  );

  assert.equal(
    policy.documentaryPublicationAllowed,
    false
  );
});

test("Historical readiness remains blocked", () => {
  const readiness =
    evaluateProductionReadiness();

  assert.equal(
    readiness.fullProductionReady,
    false
  );

  assert.equal(
    readiness.automaticActivationEnabled,
    false
  );
});

test("Official trade activation remains blocked", () => {
  const readiness =
    assessBltiProductionReadiness();

  assert.equal(
    readiness.productionActivationAllowed,
    false
  );

  assert.equal(
    readiness.officialRulingsAllowed,
    false
  );

  assert.equal(
    readiness.automaticStorageAllowed,
    false
  );
});

test("Documentary production remains blocked", () => {
  assert.equal(
    audit.subsystemReports
      .documentary
      .productionActivationEnabled,
    false
  );

  assert.equal(
    audit.subsystemReports
      .documentary
      .liveIntegrationVerified,
    false
  );

  assert.equal(
    audit.subsystemReports
      .documentary
      .authorizedBudgetCents,
    0
  );
});

test("All master restrictions remain intact", () => {
  assert.equal(
    audit.allRestrictionsIntact,
    true
  );

  assert.equal(
    audit.status,
    "activation-blocked"
  );

  for (const intact of Object.values(
    audit.restrictions
  )) {
    assert.equal(
      intact,
      true
    );
  }
});

test("Audit does not activate production", () => {
  assert.equal(
    audit.productionActivationAllowed,
    false
  );

  assert.equal(
    audit.fullProductionReady,
    false
  );

  assert.equal(
    audit.automaticPublicationAllowed,
    false
  );

  assert.equal(
    audit.automaticSpendingAllowed,
    false
  );

  assert.equal(
    FINAL_PRODUCTION_AUDIT_POLICY
      .automaticActivationEnabled,
    false
  );
});

test("Audit operations have zero external effects", () => {
  for (const value of Object.values(
    audit.auditOperations
  )) {
    assert.equal(
      value,
      0
    );
  }
});

test("Audit limitations are explicit", () => {
  assert.equal(
    audit.evidencePersistenceImplemented,
    false
  );

  assert.equal(
    audit.liveProviderHealthChecked,
    false
  );

  assert.equal(
    audit.productionEnvironmentInspected,
    false
  );
});

test("Commissioner directory includes audit page", () => {
  const links =
    COMMISSIONER_SECTIONS.flatMap(
      section => section.links
    );

  assert.ok(
    links.some(
      link =>
        link.href ===
        "/commissioner/production-audit"
    )
  );

  assert.equal(
    getActiveWebsitePath(
      "/commissioner/production-audit"
    ),
    "/commissioner"
  );
});

test("Audit page requires commissioner authentication", () => {
  const page =
    source(
      "app/commissioner/production-audit/page.tsx"
    );

  assert.ok(
    page.includes(
      "await commissioner()"
    )
  );

  assert.ok(
    page.includes(
      "if (!user)"
    )
  );

  assert.ok(
    page.includes(
      "COMMISSIONER SIGN IN REQUIRED"
    )
  );
});

test("Audit API requires commissioner authentication", () => {
  const route =
    source(
      "app/api/commissioner/production-audit/route.ts"
    );

  assert.ok(
    route.includes(
      "await commissioner()"
    )
  );

  assert.ok(
    route.includes(
      "status: 401"
    )
  );

  assert.ok(
    route.includes(
      "private, no-store"
    )
  );

  assert.ok(
    !route.includes(
      "process.env"
    )
  );
});

test("Production SQL audit is read-only", () => {
  const sql =
    source(
      "supabase/tests/production_security_audit.sql"
    );

  assert.ok(
    sql.includes(
      "begin transaction read only;"
    )
  );

  assert.ok(
    sql.trim().endsWith(
      "rollback;"
    )
  );

  assert.ok(
    sql.includes(
      "documentary_storage_registry"
    )
  );

  assert.ok(
    sql.includes(
      "season_archive_write"
    )
  );
});

test("Existing cron configuration is preserved", () => {
  const configuration =
    JSON.parse(
      source("vercel.json")
    ) as {
      crons: {
        path: string;
        schedule: string;
      }[];
    };

  const expected = [
    {
      path: "/api/cron/weekly-update",
      schedule: "0 16 * * 3",
    },
    {
      path: "/api/cron/blti-refresh",
      schedule: "0 17 * * 3",
    },
    {
      path: "/api/cron/season-finale",
      schedule: "0 18 * * 3",
    },
  ];

  for (const cron of expected) {
    assert.ok(
      configuration.crons.some(
        actual =>
          actual.path === cron.path &&
          actual.schedule === cron.schedule
      )
    );
  }

  assert.equal(
    new Set(
      configuration.crons.map(
        cron => cron.path
      )
    ).size,
    configuration.crons.length
  );
});

test("Newsletter delivery remains readiness-only", () => {
  const route =
    source(
      "app/api/cron/newsletter-email/route.ts"
    );

  assert.ok(
    route.includes(
      "deliveryEnabled: false"
    )
  );

  assert.ok(
    route.includes(
      "emailsSent: 0"
    )
  );

  assert.ok(
    route.includes(
      "commissionerApprovalRequired:"
    )
  );
});

test("Production season calendar remains correct", () => {
  assert.equal(
    audit.currentSeason,
    2026
  );

  const next =
    getFinalProductionAudit(
      new Date(
        "2027-09-15T18:00:00Z"
      )
    );

  assert.equal(
    next.currentSeason,
    2027
  );
});

console.log("");

console.log(
  `SUCCESS: ${passed} final production audit tests passed.`
);

console.log(
  JSON.stringify(
    {
      status: audit.status,
      activationRequirements:
        audit.totalRequirements,
      verifiedRequirements:
        audit.verifiedRequirements,
      pendingRequirements:
        audit.pendingRequirements,
      productionActivationAllowed:
        audit.productionActivationAllowed,
      auditOperations:
        audit.auditOperations,
    },
    null,
    2
  )
);