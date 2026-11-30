export type BltiReadinessEvidence = {
  infrastructureTestsPassed: boolean;
  sourceAccessAuthorized: boolean;
  retentionAuthorized: boolean;
  historicalCalibrationVerified: boolean;
  leagueScoringVerified: boolean;
  playerIdentityVerified: boolean;
  playerAvailabilityVerified: boolean;
  projectionsVerified: boolean;
  completeStatisticalWeekVerified: boolean;
  snapshotWriterVerified: boolean;
  snapshotReaderVerified: boolean;
  liveTradeInterfaceVerified: boolean;
  distributedRefreshLockVerified: boolean;
  productionRecoveryVerified: boolean;
  scheduledExecutionVerified: boolean;
  commissionerApprovalRecorded: boolean;
};

export const BLTI_PRODUCTION_POLICY = {
  version: "1.0.0",
  productionActivationEnabled: false,
  automaticStorageEnabled: false,
  officialRulingsEnabled: false,
} as const;

export const BLTI_CURRENT_READINESS:
  Readonly<BltiReadinessEvidence> = Object.freeze({
    infrastructureTestsPassed: false,
    sourceAccessAuthorized: false,
    retentionAuthorized: false,
    historicalCalibrationVerified: false,
    leagueScoringVerified: false,
    playerIdentityVerified: false,
    playerAvailabilityVerified: false,
    projectionsVerified: false,
    completeStatisticalWeekVerified: false,
    snapshotWriterVerified: false,
    snapshotReaderVerified: false,
    liveTradeInterfaceVerified: false,
    distributedRefreshLockVerified: false,
    productionRecoveryVerified: false,
    scheduledExecutionVerified: false,
    commissionerApprovalRecorded: false,
  });

const REQUIREMENTS: ReadonlyArray<{
  key: keyof BltiReadinessEvidence;
  label: string;
}> = [
  {
    key: "infrastructureTestsPassed",
    label: "Final infrastructure regression tests",
  },
  {
    key: "sourceAccessAuthorized",
    label: "External provider access authorization",
  },
  {
    key: "retentionAuthorized",
    label: "Historical data retention authorization",
  },
  {
    key: "historicalCalibrationVerified",
    label: "Historical trade calibration",
  },
  {
    key: "leagueScoringVerified",
    label: "League scoring reconciliation",
  },
  {
    key: "playerIdentityVerified",
    label: "Independent player identity verification",
  },
  {
    key: "playerAvailabilityVerified",
    label: "Player availability verification",
  },
  {
    key: "projectionsVerified",
    label: "Future player projection verification",
  },
  {
    key: "completeStatisticalWeekVerified",
    label: "Complete statistical week verification",
  },
  {
    key: "snapshotWriterVerified",
    label: "Production snapshot writer",
  },
  {
    key: "snapshotReaderVerified",
    label: "Production snapshot reader",
  },
  {
    key: "liveTradeInterfaceVerified",
    label: "Live player selection and evaluation",
  },
  {
    key: "distributedRefreshLockVerified",
    label: "Distributed refresh duplicate protection",
  },
  {
    key: "productionRecoveryVerified",
    label: "Production outage recovery",
  },
  {
    key: "scheduledExecutionVerified",
    label: "Actual scheduled refresh execution",
  },
  {
    key: "commissionerApprovalRecorded",
    label: "Commissioner production approval",
  },
];

export function assessBltiProductionReadiness(
  evidence: Partial<BltiReadinessEvidence> =
    BLTI_CURRENT_READINESS
) {
  const requirements = REQUIREMENTS.map(
    requirement => ({
      ...requirement,
      verified:
        evidence[requirement.key] === true,
    })
  );

  const verifiedRequirements =
    requirements.filter(
      requirement => requirement.verified
    );

  const pendingRequirements =
    requirements.filter(
      requirement => !requirement.verified
    );

  const allRequirementsVerified =
    pendingRequirements.length === 0;

  const blockers = [
    ...pendingRequirements.map(
      requirement => requirement.label
    ),
    "Production activation is disabled by policy.",
  ];

  return {
    policyVersion:
      BLTI_PRODUCTION_POLICY.version,

    status: "blocked" as const,

    totalRequirements:
      requirements.length,

    verifiedRequirementCount:
      verifiedRequirements.length,

    pendingRequirementCount:
      pendingRequirements.length,

    allRequirementsVerified,

    requirements,

    blockers,

    productionActivationAllowed:
      false as const,

    automaticStorageAllowed:
      false as const,

    officialRulingsAllowed:
      false as const,

    databaseWrites: 0 as const,
  };
}