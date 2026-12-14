
import "server-only";

import {
  getFinalProductionAudit,
} from "./final-production-audit";

import {
  evaluateProductionRelease,
} from "./production-release-verification";

import {
  getYahooAttributionStatus,
} from "./yahoo-attribution-policy";

import {
  getCommissionerMaintenanceStatus,
} from "./commissioner-maintenance-service";

export function getProductionReleaseReport(
  now = new Date()
) {
  const releaseSha =
    process.env.VERCEL_GIT_COMMIT_SHA ??
    "";

  const audit =
    getFinalProductionAudit(now);

  const verification =
    evaluateProductionRelease({
      releaseSha,
      evidence: [],
      now,
    });

  const attribution =
    getYahooAttributionStatus();

  const maintenance =
    getCommissionerMaintenanceStatus();

  return {
    mode:
      "production-verification-report",

    checkedAt: now.toISOString(),

    releaseSha,

    releaseIdentityVerified:
      verification.releaseValid,

    status:
      "production-activation-blocked",

    originalAuditRequirements:
      audit.totalRequirements,

    expandedAuditRequirements:
      verification.totalRequirements,

    independentlyVerifiedRequirements:
      0,

    evidenceCoveragePercent:
      verification.evidenceCoveragePercent,

    requirements:
      verification.requirements,

    authorization:
      audit.authorizationFlags,

    restrictions:
      audit.restrictions,

    allRestrictionsIntact:
      audit.allRestrictionsIntact,

    yahooAttribution:
      attribution,

    commissionerMaintenance:
      maintenance,

    subsystemReports:
      audit.subsystemReports,

    developmentTestsAreProductionEvidence:
      false,

    trustedEvidenceStoreConnected:
      false,

    liveProviderHealthChecked:
      false,

    productionDatabaseInspected:
      false,

    productionEnvironmentInspected:
      false,

    browserVerificationCompleted:
      false,

    productionRecoveryVerified:
      false,

    productionActivationAllowed:
      false,

    fullProductionReady:
      false,

    automaticPublicationAllowed:
      false,

    automaticSpendingAllowed:
      false,

    auditOperations:
      audit.auditOperations,
  };
}
