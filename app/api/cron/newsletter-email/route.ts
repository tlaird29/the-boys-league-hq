
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  getNewsletterAuthorization,
} from "../../../../lib/newsletter-authorization";

import {
  coordinateNewsletterDelivery,
} from "../../../../lib/newsletter-delivery-coordinator";

import {
  createNewsletterResendProvider,
} from "../../../../lib/newsletter-resend-provider";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 60;

function result(
  data: Record<string, unknown>,
  status = 200
) {

  return NextResponse.json(data, {

    status,

    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(
  req: NextRequest
) {

  const secret =
    process.env.CRON_SECRET;

  if (
    !secret ||
    req.headers.get("authorization") !==
      `Bearer ${secret}`
  ) {

    return result(
      {error:"Unauthorized"},
      401
    );
  }

  const authorization =
    getNewsletterAuthorization();

  const apiKey =
    process.env.RESEND_API_KEY || "";

  const sender =
    process.env.NEWSLETTER_FROM_EMAIL || "";

  const commissionerEmail =
    process.env.COMMISSIONER_EMAIL || "";

  const configuration = {

    resendConfigured:
      Boolean(apiKey.trim()),

    senderConfigured:
      Boolean(sender.trim()),

    commissionerConfigured:
      Boolean(
        commissionerEmail.trim()
      ),

    deliveryFlagEnabled:
      process.env
        .NEWSLETTER_VERIFIED_DELIVERY ===
      "enabled",
  };

  // Production adapters must be connected
  // and verified before this can change.

  const verifiedDatabaseAdapter = false;

  const blockers: string[] = [];

  if (
    !authorization.deliveryAuthorized
  ) {

    blockers.push(
      "Newsletter delivery is not authorized."
    );
  }

  if (
    !authorization.verifiedDraftIntegration
  ) {

    blockers.push(
      "Verified draft provenance has not been integrated."
    );
  }

  if (
    !configuration.resendConfigured
  ) {

    blockers.push(
      "Resend configuration is missing."
    );
  }

  if (
    !configuration.senderConfigured
  ) {

    blockers.push(
      "Sender configuration is missing."
    );
  }

  if (
    !configuration.commissionerConfigured
  ) {

    blockers.push(
      "Commissioner email is missing."
    );
  }

  if (
    !configuration.deliveryFlagEnabled
  ) {

    blockers.push(
      "Verified delivery flag is disabled."
    );
  }

  if (!verifiedDatabaseAdapter) {

    blockers.push(
      "Verified delivery claims and receipt persistence are not connected."
    );
  }

  const executionEnabled =
    authorization.deliveryEnabled &&
    configuration.deliveryFlagEnabled &&
    verifiedDatabaseAdapter &&
    blockers.length === 0;

  const delivery =
    await coordinateNewsletterDelivery({

      authorized:
        authorization.deliveryAuthorized,

      executionEnabled,

      loadCandidate:
        async () => null,

      claim:
        async () => false,

      verifyCurrent:
        async () => false,

      send:
        async email => {

          const provider =
            createNewsletterResendProvider({

              apiKey,

              sender,

              commissionerEmail,
            });

          return provider(email);
        },

      recordAcceptance:
        async () => false,

      recordUncertain:
        async () => {

          throw new Error(
            "Verified delivery storage is unavailable."
          );
        },
    });

  return result({

    ok: true,

    mode:
      "newsletter-delivery-readiness",

    executed: false,

    ready: false,

    deliveryEnabled: false,

    authorization,

    configuration,

    integration: {

      revisionSpecificEmail:
        true,

      providerAdapter:
        true,

      deliveryCoordinator:
        true,

      verifiedDatabaseAdapter,

      receiptPersistence:
        false,

      confirmedDeliveryTracking:
        false,
    },

    blockers,

    delivery,

    recipient:
      "Commissioner only",

    commissionerApprovalRequired:
      true,

    yahooRequests: 0,

    aiRequests: 0,

    emailsSent:
      delivery.emailsAccepted,

    databaseWrites: 0,

    message:
      "Automated newsletter delivery remains disabled pending verified integration.",
  });
}
