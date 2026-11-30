
import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  getNewsletterAuthorization,
} from "../../../../lib/newsletter-authorization";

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
      {
        error:
          "Unauthorized",
      },
      401
    );
  }

  const authorization =
    getNewsletterAuthorization();

  const configuration = {
    resendConfigured:
      Boolean(
        process.env.RESEND_API_KEY
      ),

    senderConfigured:
      Boolean(
        process.env.NEWSLETTER_FROM_EMAIL
      ),

    commissionerConfigured:
      Boolean(
        process.env.COMMISSIONER_EMAIL
      ),

    deliveryFlagEnabled:
      process.env
        .NEWSLETTER_VERIFIED_DELIVERY ===
      "enabled",
  };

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
      "Verified draft provenance " +
      "has not been integrated."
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

  // Live delivery is deliberately
  // unavailable in this development batch.
  //
  // Future implementation must verify
  // the exact draft version, authorized
  // data source and delivery eligibility
  // before calling Resend.

  return result({
    ok: true,

    mode:
      "newsletter-delivery-readiness",

    executed: false,

    ready: false,

    deliveryEnabled: false,

    authorization,

    configuration,

    blockers,

    recipient:
      "Commissioner only",

    commissionerApprovalRequired:
      true,

    yahooRequests: 0,

    aiRequests: 0,

    emailsSent: 0,

    databaseWrites: 0,

    message:
      "Automated newsletter delivery " +
      "remains disabled.",
  });
}
