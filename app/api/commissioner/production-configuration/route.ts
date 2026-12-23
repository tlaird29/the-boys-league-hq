import { NextResponse } from "next/server";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  inspectProductionConfiguration,
} from "../../../../lib/production-configuration-readiness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

function respond(
  payload: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(payload, {
    status,
    headers: HEADERS,
  });
}

export async function GET() {
  try {
    const user = await commissioner();

    if (!user) {
      return respond({
        result: "DENIED",
        message: "Commissioner authentication required.",
      }, 401);
    }

    const configuration =
      inspectProductionConfiguration(
        process.env
      );

    const missingSettings =
      configuration.groups.flatMap(group =>
        group.fields
          .filter(field =>
            field.status === "missing"
          )
          .map(field => ({
            category: group.title,
            name: field.name,
          }))
      );

    const invalidSettings =
      configuration.groups.flatMap(group =>
        group.fields
          .filter(field =>
            field.status === "invalid"
          )
          .map(field => ({
            category: group.title,
            name: field.name,
          }))
      );

    const enabledSwitches =
      configuration.switches
        .filter(item =>
          item.status !== "disabled"
        )
        .map(item => ({
          name: item.name,
          status: item.status,
        }));

    const configurationPercentage =
      configuration.totalFields > 0
        ? Math.round(
            configuration.configuredFields /
            configuration.totalFields * 100
          )
        : 0;

    const ready =
      configuration.configurationComplete &&
      configuration.preproductionSwitchesSafe &&
      configuration.independentCronStatus !==
        "invalid";

    return respond({
      test: "PRODUCTION_CONFIGURATION_VERIFICATION",

      batch: "ACTIVATION-A1",

      result: ready
        ? "CONFIGURATION_PASS"
        : "CONFIGURATION_REVIEW_REQUIRED",

      checkedAt: new Date().toISOString(),

      summary: {
        configuredSettings:
          configuration.configuredFields,

        totalSettings:
          configuration.totalFields,

        configurationPercentage,

        missingSettings:
          missingSettings.length,

        invalidSettings:
          invalidSettings.length,

        switchesRequiringReview:
          enabledSwitches.length,
      },

      missingSettings,

      invalidSettings,

      switchesRequiringReview:
        enabledSwitches,

      configurationGroups:
        configuration.groups.map(group => ({
          category: group.title,
          configured: group.configured,
          total: group.total,
          complete:
            group.configurationComplete,
        })),

      database: {
        migrationChecklist:
          configuration.database
            .migrationChecklist,

        expectedSecurityChecks:
          configuration.database
            .expectedSecurityChecks,

        preflightFile:
          configuration.database.auditFile,

        productionSchemaVerified:
          false,
      },

      automation: {
        independentBltiCronStatus:
          configuration.independentCronStatus,

        automaticActivation:
          false,

        historicalNewsletterBackfill:
          false,

        commissionerApprovalRequired:
          true,
      },

      safeguards: {
        commissionerOnly: true,
        secretValuesExposed: false,
        databaseWrites: 0,
        historicalImportsStarted: 0,
        yahooRequests: 0,
        aiRequests: 0,
        emailsSent: 0,
        amountSpentCents: 0,
        productionActivated: false,
      },

      nextStep:
        "Review the production database SQL preflight results and resolve missing configuration before enabling live services.",

      verificationLimit:
        "This report checks configuration presence and selected formats only. It does not validate provider credentials, licensing permissions, or database security.",

    });

  } catch {
    return respond({
      test: "PRODUCTION_CONFIGURATION_VERIFICATION",
      result: "FAILED",
      message:
        "Production configuration could not be inspected.",
      productionActivated: false,
    }, 500);
  }
}