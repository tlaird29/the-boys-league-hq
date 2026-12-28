import { NextResponse } from "next/server";

import {
  assessBltiProductionReadiness,
  BLTI_PRODUCTION_POLICY,
} from "../../../../../lib/blti-production-readiness";

import {
  getBltiProviderReadiness,
} from "../../../../../lib/blti-provider-registry";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET() {
  const readiness =
    assessBltiProductionReadiness();

  return NextResponse.json(
    {
      success: true,

      system: "Boys League Trade Index",

      mode: "pre-production",

      development: {
        normalizationImplemented: true,

        storageSchemaImplemented: true,

        writerInfrastructureImplemented: true,

        readerInfrastructureImplemented: true,

        atomicTransactionInfrastructureImplemented: true,

        distributedLockInfrastructureImplemented: true,

        fictionalTradeSandboxImplemented: true,

        liveIntegrationVerified: false,
      },

      policy: BLTI_PRODUCTION_POLICY,

      readiness,
      activationAudit: {
        mode: "policy-only",
        providerRegistry: getBltiProviderReadiness(),
        market: {
          qualifiedLiveConsensusVerified: false,
          supplementalEvidenceCountsAsMarket: false,
        },
        injury: {
          liveReturnTimelineVerified: false,
        },
        defense: {
          completeLeagueScoringVerified: false,
        },
        yahoo: {
          expandedAuthorizationVerified: false,
          liveRosterOwnershipVerified: false,
          lineupSettingsVerified: false,
        },
        liveEvidenceChecked: false,
        productionActivationAllowed: false,
        officialRulingsEnabled: false,
      },
      activationRequirements: [
        "Verify external provider access, use, display and retention permissions.",

        "Complete Yahoo league data import and reconciliation.",

        "Verify historical trade calibration and league scoring.",
        "Verify three independent, authorized, scoring-compatible redraft market sources.",
        "Verify live injury return timelines and complete defensive scoring.",

        "Verify real player identities, availability and projections.",

        "Connect and verify authorized production snapshot writing and reading.",

        "Enforce refresh lease ownership inside the atomic writer transaction.",

        "Connect distributed locking to the production refresh endpoint.",

        "Verify complete statistical weeks and valuation freshness.",

        "Verify live player selection and trade evaluation.",

        "Verify scheduled execution and production recovery.",

        "Record commissioner approval before enabling official rulings.",
      ],

      message:
        "Development infrastructure is available. Production activation remains blocked pending verified evidence.",
    },

    {
      status: 200,

      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}