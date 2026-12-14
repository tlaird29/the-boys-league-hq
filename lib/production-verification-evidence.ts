
export type ProductionEvidenceKind =
  | "authorization"
  | "live-integration"
  | "security"
  | "browser"
  | "recovery"
  | "release-approval";

export type ProductionVerificationEvidence = {
  requirementId: string;
  releaseSha: string;
  kind: ProductionEvidenceKind;
  reference: string;
  verifiedBy: string;
  verifiedAt: string;
  passed: boolean;
};

export const PRODUCTION_EVIDENCE_POLICY =
  Object.freeze({
    requireExactRelease: true,
    requireIndependentVerification: true,
    acceptSyntheticTestsAsProductionEvidence: false,
    automaticActivationEnabled: false,
    automaticEvidencePersistenceEnabled: false,
  });

export function validProductionRelease(
  releaseSha: string
): boolean {
  return /^[a-f0-9]{40}$/.test(
    releaseSha
  );
}

export function validProductionEvidence(
  evidence: ProductionVerificationEvidence,
  releaseSha: string,
  now = new Date()
): boolean {
  if (
    !evidence ||
    !validProductionRelease(releaseSha) ||
    evidence.releaseSha !== releaseSha ||
    !Number.isFinite(now.getTime())
  ) {
    return false;
  }

  const verifiedAt =
    Date.parse(evidence.verifiedAt);

  return (
    typeof evidence.requirementId === "string" &&
    /^[a-z0-9-]{1,100}$/.test(
      evidence.requirementId
    ) &&

    [
      "authorization",
      "live-integration",
      "security",
      "browser",
      "recovery",
      "release-approval",
    ].includes(evidence.kind) &&

    typeof evidence.reference === "string" &&
    evidence.reference.trim().length > 0 &&
    evidence.reference.length <= 500 &&

    typeof evidence.verifiedBy === "string" &&
    evidence.verifiedBy.trim().length > 0 &&
    evidence.verifiedBy.length <= 200 &&

    Number.isFinite(verifiedAt) &&
    verifiedAt <= now.getTime() &&

    evidence.passed === true
  );
}
