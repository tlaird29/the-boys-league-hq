
export type RecordBookPublicationEvidence = {
  permissions: {
    personalRetrieval: boolean;
    historicalRetention: boolean;
    leaguePublication: boolean;
  };

  source: "none" | "yahoo";
  status: string;
  verified: boolean;
  publicationAuthorized: boolean;
  coveragePercentage: number;
  recordsAvailable: boolean;
};

export function evaluateRecordBookPublication(
  evidence: RecordBookPublicationEvidence
) {
  const issues: string[] = [];

  if (evidence.permissions.personalRetrieval !== true) {
    issues.push("Personal retrieval is not authorized.");
  }

  if (evidence.permissions.historicalRetention !== true) {
    issues.push("Historical retention is not authorized.");
  }

  if (evidence.permissions.leaguePublication !== true) {
    issues.push("League publication is not authorized.");
  }

  if (evidence.source !== "yahoo") {
    issues.push("Trusted Yahoo source is not established.");
  }

  if (evidence.status !== "verified") {
    issues.push("Historical verification is incomplete.");
  }

  if (evidence.verified !== true) {
    issues.push("Historical records are not verified.");
  }

  if (evidence.publicationAuthorized !== true) {
    issues.push("Publication approval is missing.");
  }

  if (evidence.coveragePercentage !== 100) {
    issues.push("Historical coverage is incomplete.");
  }

  if (evidence.recordsAvailable !== true) {
    issues.push("Historical records are unavailable.");
  }

  return {
    allowed: issues.length === 0,
    issues,
  };
}
