
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";

import {
  BLTI_SANDBOX_POLICY,
  createBltiSandboxDataset,
  getBltiSandboxCatalog,
  evaluateBltiSandboxTrade,
} from "../lib/blti-trade-sandbox";

import {
  BLTI_PRODUCTION_POLICY,
  BLTI_CURRENT_READINESS,
  assessBltiProductionReadiness,
} from "../lib/blti-production-readiness";

import type {
  BltiReadinessEvidence,
} from "../lib/blti-production-readiness";

import {
  BLTI_LOCK_POLICY,
  BltiMemoryLockAdapter,
  runBltiTestWithRefreshLock,
} from "../lib/blti-refresh-lock";

import {
  BLTI_STORAGE_POLICY,
} from "../lib/blti-valuation-storage";

import {
  BLTI_REFRESH_POLICY,
} from "../lib/blti-valuation-refresh";

import {
  BLTI_FALLBACK_POLICY,
} from "../lib/blti-valuation-fallback";

import {
  TRADE_RULES,
} from "../lib/trade-engine";

import {
  GET as getStatus,
} from "../app/api/trade-hub/blti/status/route";

import {
  GET as getReadiness,
} from "../app/api/trade-hub/blti/readiness/route";

let passed = 0;

function check(
  condition: boolean,
  description: string
) {
  assert.ok(condition, description);

  passed++;

  console.log(`PASS: ${description}`);
}

async function main() {
  const catalog =
    getBltiSandboxCatalog();

  const dataset =
    createBltiSandboxDataset();

  check(
    catalog.length === 60 &&
    dataset.valuedPlayers === 60,
    "Sandbox catalog and dataset reconcile"
  );

  check(
    catalog.every(
      player =>
        player.id.startsWith("sandbox-player-")
    ),
    "Fictional identities remain isolated"
  );

  check(
    BLTI_SANDBOX_POLICY.maximumGap ===
      TRADE_RULES.maximumGap,
    "Trade threshold consistent"
  );

  check(
    BLTI_SANDBOX_POLICY.maximumPlayersPerSide ===
      TRADE_RULES.maximumPlayersPerSide,
    "Package limit consistent"
  );

  check(
    BLTI_SANDBOX_POLICY.surplusPlayerDiscount ===
      TRADE_RULES.surplusPlayerDiscount,
    "Surplus adjustment consistent"
  );

  check(
    BLTI_STORAGE_POLICY.maximumMarketAgeHours ===
      BLTI_FALLBACK_POLICY.freshMarketAgeHours,
    "Storage and fallback freshness consistent"
  );

  const trade = {
    a: ["sandbox-player-1"],
    b: ["sandbox-player-2"],
  };

  const adapter =
    new BltiMemoryLockAdapter();

  const locked =
    await runBltiTestWithRefreshLock(
      adapter,

      async verifyOwnership => {
        assert.equal(
          await verifyOwnership(),
          true
        );

        return evaluateBltiSandboxTrade(
          trade
        );
      }
    );

  check(
    locked.status === "completed" &&
    locked.lockAcquired &&
    locked.lockReleased,
    "Test lock coordinator and evaluator compatible"
  );

  check(
    locked.value?.assessment?.gap === 25 &&
    locked.value.assessment.withinThreshold,
    "Locked fictional evaluation preserves threshold"
  );

  check(
    locked.value?.officialRuling === null &&
    locked.value.officialRulingsEnabled === false,
    "Locked evaluation cannot issue official ruling"
  );

  check(
    locked.productionDatabaseWrites === 0 &&
    locked.value?.databaseWrites === 0,
    "Integrated fixture evaluation performs no production writes"
  );

  adapter.simulateAcquireFailure();

  let executed = false;

  const failed =
    await runBltiTestWithRefreshLock(
      adapter,

      async () => {
        executed = true;

        return evaluateBltiSandboxTrade(
          trade
        );
      }
    );

  check(
    failed.status === "failed" &&
    !executed,
    "Lock failure prevents task execution"
  );

  const recovered =
    await runBltiTestWithRefreshLock(
      adapter,

      async () =>
        evaluateBltiSandboxTrade(trade)
    );

  check(
    recovered.status === "completed",
    "Test execution recovers after acquisition failure"
  );

  const readiness =
    assessBltiProductionReadiness();

  check(
    readiness.totalRequirements === 16,
    "All sixteen production requirements retained"
  );

  check(
    readiness.pendingRequirementCount === 16 &&
    readiness.verifiedRequirementCount === 0,
    "Unverified production evidence remains pending"
  );

  check(
    readiness.status === "blocked" &&
    !readiness.productionActivationAllowed,
    "Production readiness fails closed"
  );

  const hypotheticalEvidence =
    Object.fromEntries(
      Object.keys(
        BLTI_CURRENT_READINESS
      ).map(key => [key, true])
    ) as BltiReadinessEvidence;

  const hypothetical =
    assessBltiProductionReadiness(
      hypotheticalEvidence
    );

  check(
    hypothetical.allRequirementsVerified &&
    !hypothetical.productionActivationAllowed &&
    !hypothetical.officialRulingsAllowed,
    "Evidence alone cannot override disabled activation policy"
  );

  check(
    !BLTI_PRODUCTION_POLICY.productionActivationEnabled &&
    !BLTI_PRODUCTION_POLICY.automaticStorageEnabled &&
    !BLTI_PRODUCTION_POLICY.officialRulingsEnabled,
    "Production policy remains disabled"
  );

  check(
    !BLTI_STORAGE_POLICY.automaticWritesEnabled &&
    !BLTI_REFRESH_POLICY.automaticStorageEnabled,
    "Automatic valuation storage remains disabled"
  );

  check(
    !BLTI_LOCK_POLICY.productionLocksEnabled &&
    !BLTI_LOCK_POLICY.productionRefreshEnabled,
    "Production lock and refresh remain disabled"
  );

  check(
    !BLTI_SANDBOX_POLICY.productionDataEnabled &&
    !BLTI_SANDBOX_POLICY.databaseWritesEnabled,
    "Sandbox cannot activate production data"
  );

  const statusResponse =
    await getStatus();

  const status =
    await statusResponse.json();

  check(
    statusResponse.status === 200 &&
    status.availability === "unavailable" &&
    status.snapshot === null,
    "Public valuation gateway remains unavailable"
  );

  check(
    status.infrastructure.refreshEnabled === false &&
    status.infrastructure.automaticStorageEnabled === false,
    "Public status reports disabled refresh and storage"
  );

  check(
    status.production.liveValuationsAvailable === false &&
    status.production.experimentalEvaluationAvailable === false &&
    status.production.officialRulingsEnabled === false,
    "Public status does not advertise live capabilities"
  );

  check(
    statusResponse.headers
      .get("Cache-Control")
      ?.includes("no-store") === true,
    "Status response cannot be cached"
  );

  const readinessResponse =
    await getReadiness();

  const report =
    await readinessResponse.json();

  check(
    readinessResponse.status === 200 &&
    report.success === true &&
    report.mode === "pre-production",
    "Readiness endpoint responds correctly"
  );

  check(
    report.readiness.totalRequirements === 16 &&
    report.readiness.status === "blocked",
    "Readiness endpoint preserves activation requirements"
  );

  check(
    report.development.liveIntegrationVerified === false &&
    report.readiness.productionActivationAllowed === false,
    "Development completion is not confused with live readiness"
  );

  check(
    readinessResponse.headers
      .get("Cache-Control")
      ?.includes("no-store") === true,
    "Readiness response cannot be cached"
  );

  const layout =
    readFileSync(
      "app/trade-hub/layout.tsx",
      "utf8"
    );

  const page =
    readFileSync(
      "app/trade-hub/page.tsx",
      "utf8"
    );

  check(
    layout.includes('href="/trade-hub"') &&
    layout.includes("TRADE EVALUATOR"),
    "Primary Trade Hub evaluator remains accessible"
  );

  check(
    layout.includes("NFL PLAYER DATABASE"),
    "Optional player research navigation retained"
  );

  check(
    !layout.includes('href="/trade-hub/sandbox"') &&
    !layout.includes("TEAM TRADE LAB"),
    "Experimental evaluator excluded from member navigation"
  );

  check(
    !layout.includes("<BltiStatusPanel") &&
    !layout.includes("BLTI STATUS"),
    "Technical diagnostics excluded from member layout"
  );

  check(
    layout.includes("{children}"),
    "Primary evaluator content retained"
  );

  check(
    page.includes("/api/trade-hub/unified") &&
    page.includes("UnifiedTeamSelector") &&
    page.includes("UnifiedTradeResults"),
    "Primary evaluator retains roster selection and trade results"
  );

  check(
    page.includes("EVALUATE TRADE"),
    "Trade evaluation remains on the primary page"
  );

  check(
    layout.includes("PRE-PRODUCTION MODE"),
    "Pre-production warning visible in layout"
  );

  console.log(
    `SUCCESS: ${passed} final integration checks passed.`
  );
}

main().catch(error => {
  console.error(error);

  process.exitCode = 1;
});
