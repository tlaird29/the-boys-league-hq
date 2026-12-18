import type {
  inspectProductionConfiguration,
} from "./production-configuration-readiness";

type ConfigurationReport = ReturnType<
  typeof inspectProductionConfiguration
>;

type AuditSummary = {
  allRestrictionsIntact: boolean;

  groups: readonly {
    id: string;
    totalRequirements: number;
    verifiedRequirements: number;
  }[];

  pendingRequirements: number;
};

export type ActivationSystemStatus =
  | "review-required"
  | "awaiting-authorization"
  | "configuration-incomplete"
  | "pending-verification"
  | "configuration-present";

type ActivationSystem = {
  id: string;
  title: string;
  status: ActivationSystemStatus;
  description: string;
  href: string;
  action: string;
};

export function buildCommissionerActivationOverview(
  audit: AuditSummary,
  configuration: ConfigurationReport
) {

  const group = (id: string) =>
    configuration.groups.find(
      item => item.id === id
    );

  const configured = (id: string) =>
    group(id)?.configurationComplete === true;

  const coverage = (id: string): string => {
    const selected = group(id);

    if (!selected) {
      return "Configuration group unavailable.";
    }

    return (
      `${selected.configured} of ` +
      `${selected.total} settings configured.`
    );
  };

  const verified = (id: string) => {
    const selected = audit.groups.find(
      item => item.id === id
    );

    return {
      completed:
        selected?.verifiedRequirements ?? 0,

      total:
        selected?.totalRequirements ?? 0,
    };
  };

  const authorizationVerified =
    configuration.authorization
      .yahooAmendmentVerified === true;

  const reviewRequired =
    !audit.allRestrictionsIntact ||
    !configuration.preproductionSwitchesSafe ||
    configuration.independentCronStatus ===
      "invalid";

  function dependentStatus(
    configurationGroup: string
  ): ActivationSystemStatus {

    if (reviewRequired) {
      return "review-required";
    }

    if (!authorizationVerified) {
      return "awaiting-authorization";
    }

    if (!configured(configurationGroup)) {
      return "configuration-incomplete";
    }

    return "pending-verification";
  }

  const systems: ActivationSystem[] = [
    {
      id: "configuration",

      title: "Production Configuration",

      status: reviewRequired
        ? "review-required"
        : configuration.configurationComplete
          ? "configuration-present"
          : "configuration-incomplete",

      description:
        `${configuration.configuredFields} of ` +
        `${configuration.totalFields} settings ` +
        "configured. Secret values remain hidden.",

      href:
        "/commissioner/production-configuration",

      action: "Inspect Configuration",
    },

    {
      id: "yahoo",

      title: "Yahoo Authorization",

      status: !authorizationVerified
        ? "awaiting-authorization"
        : "pending-verification",

      description:
        `${coverage("yahoo")} ` +
        "Connection credentials do not establish " +
        "expanded usage authorization.",

      href:
        "/commissioner/yahoo-status",

      action: "Review Yahoo Connection",
    },

    {
      id: "database",

      title: "Database & Storage",

      status: !configured("supabase")
        ? "configuration-incomplete"
        : "pending-verification",

      description:
        `${configuration.database.migrationChecklist.length} ` +
        "integrated migrations and " +
        `${configuration.database.expectedSecurityChecks} ` +
        "security checks require production verification.",

      href:
        "/commissioner/production-configuration",

      action: "Review Database Checklist",
    },

    {
      id: "historical",

      title: "Historical Records",

      status: dependentStatus("historical"),

      description:
        "Authorized season imports and verified " +
        "historical publication remain activation-gated.",

      href:
        "/commissioner/production-audit#historical",

      action: "Review Historical Readiness",
    },

    {
      id: "newsletter",

      title: "Weekly Newsletter",

      status: dependentStatus("newsletter"),

      description:
        "Wednesday automation requires verified " +
        "current-week evidence and commissioner approval. " +
        "Historical newsletter backfill is prohibited.",

      href:
        "/commissioner/newsletters",

      action: "Review Newsletter Workflow",
    },

    {
      id: "trade",

      title: "BLTI Trade Intelligence",

      status: dependentStatus("trade"),

      description:
        "Independent refresh configuration: " +
        `${configuration.independentCronStatus}. ` +
        "Official trade rulings remain activation-gated.",

      href:
        "/trade-hub",

      action: "Review Trade Hub",
    },

    {
      id: "finale",

      title: "Awards & Documentaries",

      status: dependentStatus("finale"),

      description:
        "Final season evidence, private media storage " +
        "and exact-revision commissioner approval " +
        "require production verification.",

      href:
        "/commissioner/season-finales",

      action: "Review Season Finale",
    },

    {
      id: "email",

      title: "Commissioner Email",

      status: configured("email")
        ? "pending-verification"
        : "configuration-incomplete",

      description:
        `${coverage("email")} ` +
        "Configuration presence does not verify delivery.",

      href:
        "/commissioner/test-email",

      action: "Review Email Connection",
    },

    {
      id: "automation",

      title: "Scheduled Automation",

      status: reviewRequired
        ? "review-required"
        : "pending-verification",

      description:
        "Scheduled execution, recovery and cost " +
        "controls require production confirmation.",

      href:
        "/commissioner/automation",

      action: "Review Automation",
    },
  ];

  const authorizationCoverage =
    verified("authorization");

  const nextAction = reviewRequired
    ? {
        id: "configuration-review",
        title: "Review production safeguards",
        description:
          "Resolve unexpected or invalid settings " +
          "before continuing activation preparation.",
        href:
          "/commissioner/production-configuration",
      }
    : !configured("supabase") ||
      !configured("yahoo")
      ? {
          id: "core-configuration",
          title: "Complete core configuration",
          description:
            "Review database, authentication and " +
            "Yahoo OAuth settings without enabling " +
            "expanded processing.",
          href:
            "/commissioner/production-configuration",
        }
      : !authorizationVerified
        ? {
            id: "yahoo-authorization",
            title: "Await verified Yahoo authorization",
            description:
              "Do not enable expanded processing " +
              "until the permitted application scope " +
              "has been confirmed.",
            href:
              "/commissioner/production-audit#authorization",
          }
        : {
            id: "production-verification",
            title: "Complete production verification",
            description:
              "Verify schema, permissions, providers, " +
              "recovery and final commissioner approval.",
            href:
              "/commissioner/production-configuration",
          };

  return {
    mode: "commissioner-readiness-only" as const,

    status: reviewRequired
      ? "policy-review-required" as const
      : "activation-blocked" as const,

    systems,

    nextAction,

    configuredFields:
      configuration.configuredFields,

    totalFields:
      configuration.totalFields,

    switchesRequiringReview:
      configuration.switchesRequiringReview,

    pendingRequirements:
      audit.pendingRequirements,

    authorizationCoverage,

    releaseControls: {
      authorizationVerified,

      databaseVerified:
        configuration.database
          .databaseSchemaVerified,

      commissionerApprovalRequired: true,

      releaseApproved: false,

      productionActivationAllowed: false,

      automaticActivationEnabled: false,

      automaticPublicationAllowed: false,

      automaticSpendingAllowed: false,

      historicalNewsletterBackfillEnabled: false,
    },

    operations: {
      yahooRequests: 0,
      databaseWrites: 0,
      storageWrites: 0,
      emailsSent: 0,
      aiRequests: 0,
      amountSpentCents: 0,
    },
  };
}

export function activationSystemStatusLabel(
  status: ActivationSystemStatus
): string {

  switch (status) {

    case "review-required":
      return "REVIEW REQUIRED";

    case "awaiting-authorization":
      return "AWAITING AUTHORIZATION";

    case "configuration-incomplete":
      return "SETTINGS INCOMPLETE";

    case "configuration-present":
      return "CONFIGURATION PRESENT";

    case "pending-verification":
      return "PENDING VERIFICATION";
  }
}