import assert from "node:assert/strict";

import {
  existsSync,
  readFileSync,
} from "node:fs";

import {
  WEBSITE_NAVIGATION,
  COMMISSIONER_SECTIONS,
  WEBSITE_INTEGRATION_POLICY,
  getActiveWebsitePath,
} from "../lib/website-directory";

import {
  getDocumentaryCoordinatorStatus,
} from "../lib/documentary-coordinator";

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
    `Missing required file: ${path}`
  );

  return readFileSync(path, "utf8");
}

function routeExists(href: string) {
  const base =
    href === "/"
      ? "app"
      : `app${href}`;

  return (
    existsSync(`${base}/page.tsx`) ||
    existsSync(`${base}/page.ts`) ||
    existsSync(`${base}/route.ts`)
  );
}

test("Navigation destinations are unique", () => {
  const paths =
    WEBSITE_NAVIGATION.map(link => link.href);

  assert.equal(
    new Set(paths).size,
    paths.length
  );
});

test("All public navigation routes exist", () => {
  for (const link of WEBSITE_NAVIGATION) {
    assert.ok(
      routeExists(link.href),
      `Missing route: ${link.href}`
    );
  }
});

test("Commissioner directory routes exist", () => {
  for (const section of COMMISSIONER_SECTIONS) {
    assert.ok(section.title.trim());
    assert.ok(section.links.length > 0);

    for (const link of section.links) {
      assert.ok(
        routeExists(link.href),
        `Missing route: ${link.href}`
      );
    }
  }
});

test("Homepage remains the dashboard", () => {
  assert.equal(
    getActiveWebsitePath("/"),
    "/"
  );
});

test("Nested archive navigation works", () => {
  assert.equal(
    getActiveWebsitePath("/seasons/2026"),
    "/seasons"
  );

  assert.equal(
    getActiveWebsitePath("/newsletters/2026/12"),
    "/newsletters"
  );

  assert.equal(
    getActiveWebsitePath("/newspaper/2026/12"),
    "/newsletters"
  );
});

test("Nested management navigation works", () => {
  assert.equal(
    getActiveWebsitePath("/commissioner/system"),
    "/commissioner"
  );

  assert.equal(
    getActiveWebsitePath("/commissioner/documentaries"),
    "/commissioner"
  );

  assert.equal(
    getActiveWebsitePath("/trade-hub/sandbox"),
    "/trade-hub"
  );
});

test("Manager and awards navigation works", () => {
  assert.equal(
    getActiveWebsitePath("/managers/example"),
    "/managers"
  );

  assert.equal(
    getActiveWebsitePath("/awards/players"),
    "/awards"
  );
});

test("Unknown routes are not incorrectly matched", () => {
  assert.equal(
    getActiveWebsitePath("/records-invalid"),
    null
  );

  assert.equal(
    getActiveWebsitePath("/unknown"),
    null
  );
});

test("Existing homepage is preserved", () => {
  assert.ok(
    WEBSITE_INTEGRATION_POLICY
      .preserveExistingHomepage
  );

  assert.ok(
    source(
      "app/components/league-navigation.tsx"
    ).includes('pathname === "/"')
  );
});

test("Commissioner HQ requires authentication", () => {
  const page =
    source("app/commissioner/page.tsx");

  assert.ok(
    page.includes("await commissioner()")
  );

  assert.ok(page.includes("if (!user)"));

  assert.ok(
    page.includes("COMMISSIONER SIGN IN REQUIRED")
  );
});

test("System Control Center requires authentication", () => {
  const page =
    source("app/commissioner/system/page.tsx");

  assert.ok(
    page.includes("await commissioner()")
  );

  assert.ok(page.includes("if (!user)"));

  assert.ok(
    page.includes("READ-ONLY CONTROL CENTER")
  );
});

test("Existing documentary tools are preserved", () => {
  const page = source(
    "app/commissioner/documentaries/page.tsx"
  );

  const requiredComponents = [
    "PersistentReviewPanel",
    "DocumentaryVersions",
    "DocumentaryNarration",
    "DocumentaryGraphics",
    "DocumentaryVideo",
    "DocumentaryArchive",
  ];

  for (const component of requiredComponents) {
    assert.ok(
      page.includes(component),
      `Missing documentary component: ${component}`
    );
  }
});

test("Existing review and revision APIs exist", () => {
  assert.ok(
    existsSync(
      "app/api/commissioner/documentaries/route.ts"
    )
  );

  assert.ok(
    existsSync(
      "app/api/commissioner/documentaries/revise/route.ts"
    )
  );
});

test("Documentary production remains disabled", () => {
  const status =
    getDocumentaryCoordinatorStatus(
      new Date("2027-01-20T18:00:00Z")
    );

  assert.equal(
    status.productionActivationEnabled,
    false
  );

  assert.equal(
    status.readyForExecution,
    false
  );

  assert.equal(
    status.readyForPublication,
    false
  );

  assert.equal(status.databaseWrites, 0);
  assert.equal(status.storageWrites, 0);
  assert.equal(status.amountSpentCents, 0);
  assert.equal(status.emailsSent, 0);
});

test("Official Trade Hub activation remains disabled", () => {
  const status =
    assessBltiProductionReadiness();

  assert.equal(
    status.productionActivationAllowed,
    false
  );

  assert.equal(
    status.officialRulingsAllowed,
    false
  );

  assert.equal(
    status.automaticStorageAllowed,
    false
  );

  assert.equal(status.databaseWrites, 0);
});

test("Website integration cannot enable production", () => {
  assert.equal(
    WEBSITE_INTEGRATION_POLICY
      .liveActivationEnabled,
    false
  );

  assert.equal(
    WEBSITE_INTEGRATION_POLICY
      .automaticPublicationEnabled,
    false
  );

  assert.equal(
    WEBSITE_INTEGRATION_POLICY
      .automaticSpendingEnabled,
    false
  );
});

test("Readiness endpoints exist", () => {
  assert.ok(
    routeExists("/api/documentaries/readiness")
  );

  assert.ok(
    routeExists("/api/trade-hub/blti/readiness")
  );
});

test("Global attribution and ticker are preserved", () => {
  const layout =
    source("app/layout.tsx");

  assert.ok(
    layout.includes("LeagueNavigation")
  );

  assert.ok(
    layout.includes("YahooAttribution")
  );

  assert.ok(
    layout.includes("BoysBottomLine")
  );
});

console.log("");

console.log(
  `SUCCESS: ${passed} website integration tests passed.`
);

console.log("Live activation: false");
console.log("Automatic publication: false");
console.log("Production spending: $0.00");