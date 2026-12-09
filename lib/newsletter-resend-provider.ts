
import "server-only";

import type {
  NewsletterApprovalEmail,
} from "./newsletter-approval-email";

export type NewsletterEmailReceipt = {
  messageId: string;
  acceptedAt: string;
};

export type NewsletterEmailProvider = (
  email: NewsletterApprovalEmail
) => Promise<NewsletterEmailReceipt>;

export type NewsletterResendConfiguration = {
  apiKey: string;
  sender: string;
  commissionerEmail: string;
};

function validRecipient(
  value: string
): boolean {

  return (
    value.length <= 254 &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/
      .test(value)
  );
}

export function createNewsletterResendProvider(
  configuration: NewsletterResendConfiguration
): NewsletterEmailProvider {

  const apiKey =
    configuration.apiKey.trim();

  const sender =
    configuration.sender.trim();

  const recipient =
    configuration.commissionerEmail.trim();

  if (
    !apiKey ||
    !sender ||
    /[\r\n]/.test(sender) ||
    !validRecipient(recipient)
  ) {

    throw new Error(
      "Invalid newsletter delivery configuration."
    );
  }

  return async email => {

    if (
      !/^boys-newsletter-[a-f0-9]{64}$/
        .test(email.idempotencyKey)
    ) {

      throw new Error(
        "Invalid newsletter delivery key."
      );
    }

    const response = await fetch(
      "https://api.resend.com/emails",
      {

        method: "POST",

        headers: {

          Authorization:
            `Bearer ${apiKey}`,

          "Content-Type":
            "application/json",

          "Idempotency-Key":
            email.idempotencyKey,
        },

        body: JSON.stringify({

          from: sender,

          to: [recipient],

          subject: email.subject,

          html: email.html,

          text: email.text,
        }),

        cache: "no-store",

        signal:
          AbortSignal.timeout(20000),
      }
    );

    if (!response.ok) {

      console.error(
        "Newsletter delivery provider failed:",
        response.status
      );

      throw new Error(
        `Email provider returned ${response.status}.`
      );
    }

    const result =
      await response.json();

    if (
      typeof result?.id !== "string" ||
      !result.id.trim() ||
      result.id.length > 200
    ) {

      throw new Error(
        "Email provider returned no valid receipt."
      );
    }

    return {

      messageId: result.id,

      acceptedAt:
        new Date().toISOString(),
    };
  };
}
