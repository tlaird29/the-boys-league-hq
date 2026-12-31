
import assert from "node:assert/strict";

import {
  existsSync,
  readFileSync,
} from "node:fs";

import {
  ACTIVATION_GUIDES,
  TROUBLESHOOTING_ISSUES,
  findTroubleshootingIssues,
} from "../lib/commissioner-support";

import {
  WEBSITE_NAVIGATION,
  COMMISSIONER_SECTIONS,
} from "../lib/website-directory";

import {
  MANUAL_APPROVALS,
  MANUAL_POLICY,
  MANUAL_SECTIONS,
} from "../lib/commissioner-operating-manual";
import {
  APPROVAL_RESPONSIBILITIES,
  COMMISSIONER_APPROVAL_POLICY,
} from "../lib/commissioner-approval-schedule";

let passed = 0;

function test(name: string, run: () => void) {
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

function verifyLink(href: string) {
  assert.ok(href.trim());

  if (href.startsWith("https://")) {
    const url = new URL(href);

    assert.equal(url.protocol, "https:");
    assert.ok(url.hostname);
    assert.equal(url.username, "");
    assert.equal(url.password, "");

    return;
  }

  assert.ok(
    href.startsWith("/") &&
      !href.startsWith("//"),
    `Invalid internal link: ${href}`
  );

  const url = new URL(
    href,
    "https://example.invalid"
  );

  const path = url.pathname.replace(/\/$/, "");

  assert.ok(
    !path.includes(".."),
    `Invalid route path: ${href}`
  );

  const base = `app${path}`;

  const candidates = [
    `${base}/page.tsx`,
    `${base}/page.ts`,
    `${base}/route.ts`,
    `${base}/route.js`,
  ];

  assert.ok(
    candidates.some(file => existsSync(file)),
    `Missing internal route: ${href}`
  );
}

test("Public navigation destinations exist", () => {
  for (const link of WEBSITE_NAVIGATION) {
    verifyLink(link.href);
  }
});

test("Commissioner navigation destinations exist", () => {
  for (const section of COMMISSIONER_SECTIONS) {
    for (const link of section.links) {
      verifyLink(link.href);
    }
  }
});

test("Every activation guide has working route references", () => {
  for (const guide of Object.values(
    ACTIVATION_GUIDES
  )) {
    for (const link of guide.links) {
      verifyLink(link.href);
    }
  }
});

test("Every troubleshooting topic has working route references", () => {
  for (const issue of TROUBLESHOOTING_ISSUES) {
    for (const link of issue.links) {
      verifyLink(link.href);
    }
  }
});

test("Activation categories identify responsible parties", () => {
  for (const guide of Object.values(
    ACTIVATION_GUIDES
  )) {
    assert.ok(guide.owner.trim());
    assert.ok(guide.action.trim());
    assert.ok(guide.verification.trim());
    assert.ok(guide.links.length > 0);
  }
});

test("Troubleshooting topics have unique identifiers", () => {
  const ids = TROUBLESHOOTING_ISSUES.map(
    issue => issue.id
  );

  assert.equal(
    new Set(ids).size,
    ids.length
  );
});

test("Every troubleshooting topic has an activation category", () => {
  for (const issue of TROUBLESHOOTING_ISSUES) {
    assert.ok(
      Object.hasOwn(
        ACTIVATION_GUIDES,
        issue.category
      )
    );
  }
});

test("Every problem includes actionable instructions", () => {
  for (const issue of TROUBLESHOOTING_ISSUES) {
    assert.ok(issue.title.trim());
    assert.ok(issue.possibleCauses.length > 0);
    assert.ok(issue.steps.length > 0);
    assert.ok(issue.verification.trim());
    assert.ok(issue.escalation.trim());
  }
});

test("Empty search returns all topics", () => {
  assert.equal(
    findTroubleshootingIssues("").length,
    TROUBLESHOOTING_ISSUES.length
  );

  assert.equal(
    findTroubleshootingIssues("   ").length,
    TROUBLESHOOTING_ISSUES.length
  );
});

test("Search is case insensitive", () => {
  assert.deepEqual(
    findTroubleshootingIssues("YAHOO"),
    findTroubleshootingIssues("yahoo")
  );
});

test("Search handles extra whitespace", () => {
  assert.deepEqual(
    findTroubleshootingIssues(" approval   email "),
    findTroubleshootingIssues("approval email")
  );
});

test("Search locates common commissioner problems", () => {
  const cases = [
    ["Yahoo disconnected", "yahoo"],
    ["historical statistics", "records"],
    ["weekly newsletter", "newsletter"],
    ["approval email", "email"],
    ["player values", "trade"],
    ["annual awards", "awards"],
    ["recap video", "video"],
    ["deployment failed", "deployment"],
    ["wrong fantasy season", "rollover"],
  ];

  for (const [query, expected] of cases) {
    assert.ok(
      findTroubleshootingIssues(query)
        .some(issue => issue.id === expected),
      `Search failed: ${query}`
    );
  }
});

test("Unknown searches do not return unrelated topics", () => {
  assert.equal(
    findTroubleshootingIssues(
      "unmatched-fixture-987654321"
    ).length,
    0
  );
});

const protectedPages = [
  "app/commissioner/page.tsx",
  "app/commissioner/manual/page.tsx",
  "app/commissioner/production-audit/page.tsx",
  "app/commissioner/system/page.tsx",
  "app/commissioner/automation/page.tsx",
];

test("Commissioner pages retain authentication checks", () => {
  for (const path of protectedPages) {
    const page = source(path);

    assert.ok(
      page.includes("await commissioner()"),
      `Missing authentication: ${path}`
    );

    assert.ok(
      page.includes("if (!user)"),
      `Missing unauthorized guard: ${path}`
    );

    assert.ok(
      page.includes("COMMISSIONER SIGN IN REQUIRED"),
      `Missing sign-in requirement: ${path}`
    );
  }
});

test("Activation requirements remain grouped", () => {
  const page = source(
    "app/commissioner/production-audit/page.tsx"
  );

  assert.ok(page.includes("ACTIVATION CENTER"));
  assert.ok(page.includes("audit.groups.map"));
  assert.ok(page.includes("group.requirements.map"));
  assert.ok(page.includes("audit.authorizationFlags"));
  assert.ok(page.includes("audit.restrictions"));
  assert.ok(page.includes("LIVE ACTIVATION BLOCKED"));
});

test("Troubleshooting retains advanced diagnostics", () => {
  const page = source(
    "app/commissioner/system/page.tsx"
  );

  for (const required of [
    "TROUBLESHOOTING CENTER",
    "ADVANCED DIAGNOSTICS",
    "getFinalProductionAudit()",
    "getDocumentaryCoordinatorStatus()",
    "assessBltiProductionReadiness()",
    'method="get"',
  ]) {
    assert.ok(
      page.includes(required),
      `Missing troubleshooting feature: ${required}`
    );
  }
});

test("Support interface does not initiate production operations", () => {
  for (const path of [
    "app/commissioner/system/page.tsx",
    "app/commissioner/production-audit/page.tsx",
  ]) {
    const page = source(path);

    assert.ok(!page.includes('"use server"'));
    assert.ok(!page.includes("fetch("));
    assert.ok(!page.includes(".insert("));
    assert.ok(!page.includes(".update("));
    assert.ok(!page.includes(".delete("));
    assert.ok(!page.includes('method="post"'));
  }
});

test("Support interface retains mobile and keyboard styling", () => {
  const css = source(
    "app/commissioner/support.module.css"
  );

  assert.ok(css.includes("@media"));
  assert.ok(css.includes(":focus-visible"));
  assert.ok(css.includes(".group"));
  assert.ok(css.includes(".issue"));
  assert.ok(css.includes(".search"));
});

test("Commissioner HQ uses the same read-only release priority as Activation Center", () => {
  const page = source("app/commissioner/page.tsx");
  const guard = page.indexOf("if (!user)");
  const inspection = page.indexOf("inspectProductionConfiguration(process.env)");
  assert.ok(guard >= 0 && inspection > guard);
  assert.ok(page.includes("buildCommissionerActivationOverview(audit, configuration)"));
  assert.ok(page.includes("overview.nextAction.title"));
  assert.ok(page.includes("href={overview.nextAction.href}"));
  assert.ok(page.includes("overview.configuredFields"));
  assert.ok(page.includes("overview.switchesRequiringReview"));
  assert.ok(page.includes("Official trade rulings remain gated."));
  assert.ok(!page.includes("fetch("));
  assert.ok(!page.includes(".insert("));
  assert.ok(!page.includes(".update("));
  assert.ok(!page.includes(".delete("));
  assert.ok(!source("app/commissioner/production-audit/page.tsx").includes("Recommended starting point:"));
});

test("Global menu retains navigation and keyboard dismissal", () => {
  const nav = source("app/components/league-navigation.tsx");
  assert.ok(nav.includes('pathname === "/"'));
  assert.ok(nav.includes("WEBSITE_NAVIGATION.map"));
  assert.ok(nav.includes("getActiveWebsitePath(pathname)"));
  assert.ok(nav.includes("}, [pathname]);"));
  assert.ok(nav.includes('event.key === "Escape"'));
  assert.ok(nav.includes("menuButton.current?.focus()"));
  assert.ok(nav.includes("aria-expanded={expanded}"));
  assert.ok(nav.includes('aria-controls="league-navigation"'));
  assert.ok(nav.includes("@media (max-width: 360px)"));
});

test("Narrow screens retain readable metrics, touch targets and anchor offsets", () => {
  const css = source("app/commissioner/support.module.css");
  assert.ok(css.includes("overflow-wrap: anywhere"));
  assert.ok(css.includes("min-height: 44px"));
  assert.ok(css.includes("scroll-margin-top: 150px"));
  assert.ok(css.includes("scroll-margin-top: 90px"));
  assert.ok(css.includes("@media (max-width: 380px)"));
});

test("Operating manual reflects exactly the three routine approval responsibilities", () => {
  assert.deepEqual(MANUAL_APPROVALS.map(item => item.category), Object.keys(APPROVAL_RESPONSIBILITIES));
  for (const item of MANUAL_APPROVALS) {
    const policy = APPROVAL_RESPONSIBILITIES[item.category];
    assert.equal(item.href, policy.href);
    assert.equal(item.reminder, policy.reminder);
    assert.ok(item.steps.length >= 3);
    assert.ok(item.verify.trim());
    assert.ok(item.links.some(link => link.href === policy.href));
    for (const link of item.links) verifyLink(link.href);
  }
  for (const section of MANUAL_SECTIONS) {
    for (const link of section.links) verifyLink(link.href);
  }
  assert.equal(new Set(MANUAL_SECTIONS.map(section => section.id)).size, MANUAL_SECTIONS.length);
});

test("Operating manual accurately reflects scheduled checks and conservative policies", () => {
  const schedules = JSON.parse(source("vercel.json")).crons;
  assert.equal(schedules.find((item: { path: string }) => item.path === "/api/cron/weekly-update").schedule, "0 16 * * 3");
  assert.equal(MANUAL_POLICY.timezone, "America/Boise");
  assert.equal(MANUAL_POLICY.maximumRemindersPerRevision, COMMISSIONER_APPROVAL_POLICY.maximumRemindersPerRevision);
  assert.equal(MANUAL_POLICY.automaticApprovalEnabled, false);
  assert.equal(MANUAL_POLICY.automaticDeliveryEnabled, false);
  assert.equal(MANUAL_POLICY.historicalNewsletterBackfill, false);
  assert.equal(MANUAL_POLICY.officialTradeRulingsEnabled, false);
  assert.ok(MANUAL_SECTIONS.some(section => section.id === "before-activation"));
});

test("Manual link and page are read-only and protected", () => {
  const hq = source("app/commissioner/page.tsx");
  assert.ok(hq.includes('href="/commissioner/manual"'));
  const page = source("app/commissioner/manual/page.tsx");
  assert.ok(page.includes('dynamic = "force-dynamic"'));
  assert.ok(page.indexOf("if (!user)") < page.indexOf("COMMISSIONER OPERATING MANUAL"));
  assert.ok(page.includes("not a live readiness report"));
  for (const operation of ['"use server"', "fetch(", ".insert(", ".update(", ".delete(", 'method="post"']) {
    assert.ok(!page.includes(operation), operation);
  }
});

console.log("");
console.log(
  `SUCCESS: ${passed} commissioner support regression tests passed.`
);
console.log(
  "External link syntax checked; external availability not tested."
);
