
import { NextResponse } from "next/server";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "../../../../lib/newsletter-authorization";

import {
  createNewsletterExecutionStore,
} from "../../../../lib/newsletter-execution-store";

import {
  verifyNewsletterWebhook,
  parseNewsletterDeliveryEvent,
} from "../../../../lib/newsletter-webhook-verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(
  status: number,
  result: string
) {
  return NextResponse.json(
    { status: result },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(
  request: Request
) {
  const authorization =
    getNewsletterAuthorization();

  if (
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorization.deliveryEnabled ||
    process.env.NEWSLETTER_VERIFIED_DELIVERY
      !== "enabled" ||
    process.env.NEWSLETTER_DELIVERY_WEBHOOK
      !== "enabled"
  ) {
    return respond(503, "disabled");
  }

  const secret =
    process.env.RESEND_WEBHOOK_SECRET;

  if (!secret) {
    return respond(503, "unconfigured");
  }

  const contentLength = Number(
    request.headers.get("content-length") ?? 0
  );

  if (
    !Number.isFinite(contentLength) ||
    contentLength < 0 ||
    contentLength > 65536
  ) {
    return respond(413, "payload-too-large");
  }

  let body: string;

  try {
    const reader =
      request.body?.getReader();

    if (!reader) {
      return respond(400, "missing-payload");
    }

    const chunks: Uint8Array[] = [];
    let bytes = 0;

    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > 65536) {
        await reader.cancel();

        return respond(
          413,
          "payload-too-large"
        );
      }

      chunks.push(value);
    }

    body = new TextDecoder(
      "utf-8",
      { fatal: true }
    ).decode(
      Buffer.concat(chunks)
    );

  } catch {
    return respond(400, "invalid-payload");
  }

  const headers = {
    id:
      request.headers.get("svix-id") ?? "",
    timestamp:
      request.headers.get("svix-timestamp") ?? "",
    signature:
      request.headers.get("svix-signature") ?? "",
  };

  if (
    !verifyNewsletterWebhook(
      body,
      headers,
      secret
    )
  ) {
    return respond(401, "invalid-signature");
  }

  let payload: unknown;

  try {
    payload = JSON.parse(body);
  } catch {
    return respond(400, "invalid-json");
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    !("type" in payload)
  ) {
    return respond(400, "invalid-event");
  }

  if (
    payload.type !== "email.delivered"
  ) {
    return respond(200, "ignored");
  }

  const event =
    parseNewsletterDeliveryEvent(body);

  if (!event) {
    return respond(400, "invalid-delivery");
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return respond(503, "unconfigured");
  }

  try {
    const client = createClient(
      url,
      key,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    const store =
      createNewsletterExecutionStore(
        client
      );

    const result =
      await store.confirmDelivery(
        event.messageId,
        event.deliveredAt
      );

    switch (result.status) {
      case "recorded":
        return respond(200, "confirmed");

      case "unchanged":
        return respond(409, "not-recorded");

      case "invalid":
        return respond(400, "invalid-delivery");

      case "blocked":
        return respond(503, "disabled");

      default:
        return respond(503, "storage-unavailable");
    }

  } catch {
    return respond(
      503,
      "storage-unavailable"
    );
  }
}
