type Environment = Readonly<
  Record<string, string | undefined>
>;

type ValidationKind =
  | "present"
  | "email"
  | "url"
  | "yahoo-callback"
  | "encryption-key"
  | "season"
  | "week"
  | "date";

type ConfigurationField = {
  name: string;
  kind: ValidationKind;
};

type ConfigurationGroup = {
  id: string;
  title: string;
  fields: readonly ConfigurationField[];
};

export const PRODUCTION_CONFIGURATION_GROUPS:
  readonly ConfigurationGroup[] = [
    {
      id: "supabase",
      title: "Database and Authentication",
      fields: [
        {
          name: "NEXT_PUBLIC_SUPABASE_URL",
          kind: "url",
        },
        {
          name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
          kind: "present",
        },
        {
          name: "SUPABASE_SERVICE_ROLE_KEY",
          kind: "present",
        },
        {
          name: "COMMISSIONER_EMAIL",
          kind: "email",
        },
        {
          name: "CRON_SECRET",
          kind: "present",
        },
      ],
    },

    {
      id: "yahoo",
      title: "Yahoo OAuth Connection",
      fields: [
        {
          name: "YAHOO_CLIENT_ID",
          kind: "present",
        },
        {
          name: "YAHOO_CLIENT_SECRET",
          kind: "present",
        },
        {
          name: "YAHOO_REDIRECT_URI",
          kind: "yahoo-callback",
        },
        {
          name: "TOKEN_ENCRYPTION_KEY",
          kind: "encryption-key",
        },
      ],
    },

    {
      id: "email",
      title: "Commissioner Email",
      fields: [
        {
          name: "RESEND_API_KEY",
          kind: "present",
        },
        {
          name: "RESEND_FROM_EMAIL",
          kind: "present",
        },
      ],
    },

    {
      id: "historical",
      title: "Historical Archives",
      fields: [
        {
          name: "HISTORICAL_AUTHORIZATION_REFERENCE",
          kind: "present",
        },
        {
          name: "HISTORICAL_COMMISSIONER_ID",
          kind: "present",
        },
        {
          name: "SEASON_ARCHIVE_AUTHORIZATION_REFERENCE",
          kind: "present",
        },
      ],
    },

    {
      id: "newsletter",
      title: "Forward-Only Newsletter",
      fields: [
        {
          name: "NEWSLETTER_AUTHORIZATION_REFERENCE",
          kind: "present",
        },
        {
          name: "NEWSLETTER_FIRST_SEASON",
          kind: "season",
        },
        {
          name: "NEWSLETTER_FIRST_WEEK",
          kind: "week",
        },
        {
          name: "NEWSLETTER_ACTIVATED_AT",
          kind: "date",
        },
        {
          name: "OPENAI_API_KEY",
          kind: "present",
        },
      ],
    },

    {
      id: "trade",
      title: "BLTI Production Integration",
      fields: [
        {
          name: "BLTI_AUTHORIZATION_REFERENCE",
          kind: "present",
        },
        {
          name: "BLTI_CURRENT_LEAGUE_KEY",
          kind: "present",
        },
        {
          name: "BLTI_CURRENT_SEASON",
          kind: "season",
        },
      ],
    },

    {
      id: "finale",
      title: "Awards and Documentaries",
      fields: [
        {
          name: "ANNUAL_AWARD_AUTHORIZATION_REFERENCE",
          kind: "present",
        },
        {
          name: "HISTORICAL_FINALE_AUTHORIZATION_REFERENCE",
          kind: "present",
        },
      ],
    },
  ];

type ProductionSwitch = {
  name: string;
  enabledValue: string;
  disabledValue: string;
};

const enabledSwitch = (
  name: string
): ProductionSwitch => ({
  name,
  enabledValue: "enabled",
  disabledValue: "disabled",
});

export const PRODUCTION_ACTIVATION_SWITCHES:
  readonly ProductionSwitch[] = [
    {
      name: "HISTORICAL_DATABASE_ENABLED",
      enabledValue: "true",
      disabledValue: "false",
    },

    ...[
      "NEWSLETTER_GENERATION",
      "NEWSLETTER_SOURCE_WRITER",
      "NEWSLETTER_SCHEDULED_DELIVERY",
      "NEWSLETTER_VERIFIED_DELIVERY",
      "NEWSLETTER_WEEKLY_EXECUTION",

      "BLTI_UNIFIED_REFRESH",
      "BLTI_SNAPSHOT_READS",
      "BLTI_SNAPSHOT_WRITES",

      "COMMISSIONER_REMINDERS",

      "ANNUAL_AWARD_READS",
      "ANNUAL_AWARD_WRITES",
      "ANNUAL_AWARD_PUBLICATION",

      "HISTORICAL_FINALE_EXECUTION",
      "FINALE_APPROVED_PUBLICATION",

      "DOCUMENTARY_PRIVATE_UPLOAD",
      "SEASON_VIDEO_PUBLICATION",

      "SEASON_ARCHIVE_READS",
      "DOCUMENTARY_PUBLISHED_PLAYBACK",
      "DOCUMENTARY_PUBLISHED_DOWNLOAD",

      "AUTOMATIC_SEASON_ROLLOVER",
    ].map(enabledSwitch),
  ];

export const PRODUCTION_PREFLIGHT_MIGRATIONS = [
  "supabase/007_season_archive_storage.sql",
  "supabase/008_season_archive_atomic_writer.sql",
  "supabase/009_season_archive_reader.sql",
  "supabase/010_season_archive_recipient_identity.sql",
  "supabase/011_documentary_storage.sql",

  "supabase/migrations/202612070001_career_record_snapshots.sql",

  "supabase/migrations/202612090010_newsletter_execution_records.sql",
  "supabase/migrations/202612090011_newsletter_atomic_publication.sql",
  "supabase/migrations/202612090014_season_video_reviews.sql",
  "supabase/migrations/202612090015_commissioner_approval_queue.sql",
  "supabase/migrations/202612090016_automatic_season_registry.sql",

  "supabase/migrations/202612100017_newsletter_delivery_schedule.sql",

  "supabase/migrations/202612110001_annual_award_editions.sql",

  "supabase/migrations/202612140001_historical_finale_execution.sql",

  "supabase/migrations/202612150001_newsletter_week_evidence.sql",
  "supabase/migrations/202612150002_newsletter_integration.sql",

  "supabase/migrations/202612160001_documentary_approval_integration.sql",
  "supabase/migrations/202612160002_documentary_private_storage.sql",
  "supabase/migrations/202612160003_documentary_commissioner_review.sql",
  "supabase/migrations/202612160004_verified_season_rollover.sql",
  "supabase/migrations/202612160005_annual_award_approval_integration.sql",
  "supabase/migrations/202612160006_approved_finale_publication.sql",
  "supabase/migrations/202612160007_published_documentary_reader.sql",
] as const;

function validHttpsUrl(
  value: string,
  callbackOnly = false
): boolean {
  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return false;
    }

    return callbackOnly
      ? url.pathname === "/api/yahoo/callback"
      : url.pathname === "/";

  } catch {
    return false;
  }
}

function validConfigurationValue(
  value: string,
  kind: ValidationKind
): boolean {
  if (!value || value !== value.trim()) {
    return false;
  }

  switch (kind) {

    case "present":
      return true;

    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        .test(value);

    case "url":
      return validHttpsUrl(value);

    case "yahoo-callback":
      return validHttpsUrl(value, true);

    case "encryption-key":
      return /^[a-fA-F0-9]{64}$/.test(value);

    case "season":
      return (
        /^\d{4}$/.test(value) &&
        Number(value) >= 2020 &&
        Number(value) <= 2100
      );

    case "week":
      return (
        /^\d{1,2}$/.test(value) &&
        Number(value) >= 1 &&
        Number(value) <= 20
      );

    case "date":
      return (
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
          .test(value) &&
        Number.isFinite(Date.parse(value))
      );

    default:
      return false;
  }
}

export function inspectProductionConfiguration(
  environment: Environment
) {
  const groups =
    PRODUCTION_CONFIGURATION_GROUPS.map(
      group => {

        const fields = group.fields.map(
          field => {
            const value =
              environment[field.name];

            const status =
              !value?.trim()
                ? "missing" as const
                : validConfigurationValue(
                    value,
                    field.kind
                  )
                  ? "configured" as const
                  : "invalid" as const;

            return {
              name: field.name,
              status,
            };
          }
        );

        const configured = fields.filter(
          field =>
            field.status === "configured"
        ).length;

        return {
          id: group.id,
          title: group.title,

          fields,
          configured,

          total: fields.length,

          configurationComplete:
            configured === fields.length,
        };
      }
    );

  const switches =
    PRODUCTION_ACTIVATION_SWITCHES.map(
      item => {

        const value =
          environment[item.name];

        const status =
          value === undefined ||
          value === item.disabledValue
            ? "disabled" as const
            : value === item.enabledValue
              ? "enabled-review-required" as const
              : "invalid" as const;

        return {
          name: item.name,
          status,
          expectedPreproductionValue:
            item.disabledValue,
        };
      }
    );

  const configuredFields = groups.reduce(
    (total, group) =>
      total + group.configured,
    0
  );

  const totalFields = groups.reduce(
    (total, group) =>
      total + group.total,
    0
  );

  const switchesRequiringReview =
    switches.filter(
      item => item.status !== "disabled"
    ).length;

  const independentSetting =
    environment.BLTI_INDEPENDENT_CRONS;

  const independentCronStatus =
    independentSetting === undefined ||
    independentSetting === "enabled"
      ? "enabled"
      : independentSetting === "disabled"
        ? "paused"
        : "invalid";

  const configurationComplete =
    configuredFields === totalFields;

  const preproductionSwitchesSafe =
    switchesRequiringReview === 0;

  return {
    mode: "configuration-inspection-only" as const,

    groups,
    configuredFields,
    totalFields,
    configurationComplete,

    switches,
    switchesRequiringReview,
    preproductionSwitchesSafe,

    independentCronStatus,

    status:
      !preproductionSwitchesSafe ||
      independentCronStatus === "invalid"
        ? "configuration-review-required" as const
        : configurationComplete
          ? "configuration-present" as const
          : "configuration-incomplete" as const,

    database: {
      migrationChecklist:
        PRODUCTION_PREFLIGHT_MIGRATIONS.map(
          path => ({
            path,
            status: "not-verified" as const,
          })
        ),

      expectedSecurityChecks: 64,

      auditFile:
        "supabase/tests/production_activation_preflight.sql",

      databaseSchemaVerified: false,
      baseSchemaVerified: false,
      storagePermissionsVerified: false,
      migrationExecutionEnabled: false,
    },

    authorization: {
      yahooAmendmentVerified: false,
      authorizationReferencesVerified: false,
      historicalNewsletterBackfillEnabled: false,
      commissionerApprovalRequired: true,
    },

    liveProviderHealthChecked: false,
    emailDeliveryVerified: false,
    aiProviderVerified: false,

    productionActivationAllowed: false,
    automaticPublicationAllowed: false,
    automaticSpendingAllowed: false,

    operations: {
      providerRequests: 0,
      databaseWrites: 0,
      storageWrites: 0,
      emailsSent: 0,
      aiRequests: 0,
      amountSpentCents: 0,
    },
  };
}