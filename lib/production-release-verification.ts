
import "server-only";

import {
  ACTIVATION_GROUPS,
  getFinalProductionAudit,
} from "./final-production-audit";

import {
  validProductionEvidence,
  validProductionRelease,
  type ProductionEvidenceKind,
  type ProductionVerificationEvidence,
} from "./production-verification-evidence";

const ADDITIONAL_REQUIREMENTS = [
  {
    id: "forward-only-newsletters",
    title:
      "Forward-only newsletter production",
    kind: "live-integration",
  },
  {
    id: "official-yahoo-logo",
    title:
      "Official Yahoo branding on applicable outputs",
    kind: "browser",
  },
  {
    id: "commissioner-reminders",
    title:
      "Commissioner-only approval reminders",
    kind: "live-integration",
  },
  {
    id: "automatic-season-rollover",
    title:
      "Automatic annual season transition",
    kind: "live-integration",
  },
  {
    id: "fresh-season-player-valuations",
    title:
      "New-season player valuation initialization",
    kind: "live-integration",
  },
  {
    id: "historical-finale-backfill",
    title:
      "Historical awards archives and documentaries",
    kind: "live-integration",
  },
  {
    id: "final-video-only-approval",
    title:
      "Final video approval without separate script approval",
    kind: "live-integration",
  },
] as const;

function requiredEvidenceKind(
  groupId: string,
  requirementId: string
): ProductionEvidenceKind {

  if (
    requirementId ===
      "infrastructure-release"
  ) {
    return "release-approval";
  }

  if (
    requirementId ===
      "infrastructure-recovery"
  ) {
    return "recovery";
  }

  if (
    requirementId ===
      "infrastructure-browser" ||
    requirementId === "attribution"
  ) {
    return "browser";
  }

  if (
    requirementId.startsWith("security-")
  ) {
    return "security";
  }

  if (
    groupId === "authorization" ||
    requirementId ===
      "trade-provider-rights"
  ) {
    return "authorization";
  }

  return "live-integration";
}

export function getReleaseRequirements() {
  const original =
    ACTIVATION_GROUPS.flatMap(
      group =>
        group.requirements.map(
          requirement => ({
            id: requirement.id,
            title: requirement.title,
            group: group.id,
            kind: requiredEvidenceKind(
              group.id,
              requirement.id
            ),
          })
        )
    );

  return [
    ...original,

    ...ADDITIONAL_REQUIREMENTS.map(
      requirement => ({
        ...requirement,
        group: "automation-completion",
      })
    ),
  ];
}

export function evaluateProductionRelease(
  input: {
    releaseSha: string;
    evidence:
      readonly ProductionVerificationEvidence[];
    now?: Date;
  }
) {
  const now = input.now ?? new Date();

  const requirements =
    getReleaseRequirements();

  const releaseValid =
    validProductionRelease(
      input.releaseSha
    );

  const groupedEvidence =
    new Map<
      string,
      ProductionVerificationEvidence[]
    >();

  const knownIds = new Set(
    requirements.map(
      requirement => requirement.id
    )
  );

  const blockers: string[] = [];

  if (!releaseValid) {
    blockers.push(
      "Valid production commit required."
    );
  }

  if (
    !Number.isFinite(now.getTime())
  ) {
    blockers.push(
      "Invalid verification timestamp."
    );
  }

  for (const evidence of input.evidence) {
    if (
      !evidence ||
      !knownIds.has(
        evidence.requirementId
      )
    ) {
      blockers.push(
        "Unknown verification requirement."
      );

      continue;
    }

    const existing =
      groupedEvidence.get(
        evidence.requirementId
      ) ?? [];

    existing.push(evidence);

    groupedEvidence.set(
      evidence.requirementId,
      existing
    );
  }

  const results =
    requirements.map(requirement => {
      const matches =
        groupedEvidence.get(
          requirement.id
        ) ?? [];

      const evidence =
        matches.length === 1
          ? matches[0]
          : null;

      const evidenceAccepted =
        releaseValid &&
        evidence !== null &&
        evidence.kind ===
          requirement.kind &&
        validProductionEvidence(
          evidence,
          input.releaseSha,
          now
        );

      return {
        ...requirement,

        evidenceAccepted,

        status: evidenceAccepted
          ? "evidence-present" as const
          : "pending-verification" as const,

        reference: evidenceAccepted
          ? evidence?.reference ?? null
          : null,
      };
    });

  const evidencePresent =
    results.filter(
      requirement =>
        requirement.evidenceAccepted
    ).length;

  const audit =
    getFinalProductionAudit(now);

  return {
    releaseSha: input.releaseSha,

    releaseValid,

    status:
      blockers.length > 0
        ? "blocked"
        : "verification-required",

    blockers,

    requirements: results,

    totalRequirements:
      results.length,

    evidencePresent,

    pendingEvidence:
      results.length -
      evidencePresent,

    evidenceCoveragePercent:
      Math.round(
        evidencePresent /
        results.length *
        100
      ),

    evidenceIndependentlyVerified: false,

    trustedEvidenceStoreConnected: false,

    productionRestrictionsIntact:
      audit.allRestrictionsIntact,

    productionActivationAllowed: false,

    automaticActivationEnabled: false,

    fullProductionReady: false,

    databaseWrites: 0,

    providerRequests: 0,

    amountSpentCents: 0,
  };
}
