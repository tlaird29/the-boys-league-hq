
import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

export type NewsletterWebhookHeaders = {
  id: string;
  timestamp: string;
  signature: string;
};

export type NewsletterDeliveryEvent = {
  messageId: string;
  deliveredAt: string;
};

export function verifyNewsletterWebhook(
  body: string,
  headers: NewsletterWebhookHeaders,
  secret: string,
  now = Date.now()
): boolean {
  if (
    !secret.startsWith("whsec_") ||
    !headers.id ||
    headers.id.length > 200 ||
    !/^\d{1,12}$/.test(headers.timestamp) ||
    !headers.signature ||
    headers.signature.length > 4096 ||
    Buffer.byteLength(body, "utf8") > 65536
  ) {
    return false;
  }

  const timestamp = Number(headers.timestamp);

  if (
    !Number.isSafeInteger(timestamp) ||
    Math.abs(now / 1000 - timestamp) > 300
  ) {
    return false;
  }

  try {
    const encodedSecret = secret.slice(6);

    if (
      !/^[A-Za-z0-9+/]+={0,2}$/.test(
        encodedSecret
      )
    ) {
      return false;
    }

    const key = Buffer.from(
      encodedSecret,
      "base64"
    );

    if (key.length < 16) {
      return false;
    }

    const signedContent =
      `${headers.id}.${headers.timestamp}.${body}`;

    const expected = createHmac(
      "sha256",
      key
    )
      .update(signedContent, "utf8")
      .digest();

    return headers.signature
      .split(/\s+/)
      .some(signature => {
        const [version, value, extra] =
          signature.split(",");

        if (
          version !== "v1" ||
          !value ||
          extra !== undefined ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(value)
        ) {
          return false;
        }

        const received = Buffer.from(
          value,
          "base64"
        );

        return (
          received.length === expected.length &&
          timingSafeEqual(received, expected)
        );
      });

  } catch {
    return false;
  }
}

export function parseNewsletterDeliveryEvent(
  body: string,
  now = Date.now()
): NewsletterDeliveryEvent | null {
  try {
    const event = JSON.parse(body);

    if (
      event?.type !== "email.delivered"
    ) {
      return null;
    }

    const messageId =
      event?.data?.email_id;

    const deliveredAt =
      event?.created_at;

    if (
      typeof messageId !== "string" ||
      !messageId.trim() ||
      messageId.length > 200 ||
      typeof deliveredAt !== "string"
    ) {
      return null;
    }

    const timestamp =
      Date.parse(deliveredAt);

    if (
      !Number.isFinite(timestamp) ||
      timestamp > now + 300000
    ) {
      return null;
    }

    return {
      messageId,
      deliveredAt:
        new Date(timestamp).toISOString(),
    };

  } catch {
    return null;
  }
}
