
import {
  newsletterApprovalUrl,
  newsletterDeliveryKey,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  validArticleSections,
  type ArticleSection,
} from "./newsletter-article-generation";

export type NewsletterApprovalEmail = {
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
  approvalUrl: string;
};

function escapeHtml(
  value: string
): string {

  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildNewsletterApprovalEmail(
  identity: NewsletterDeliveryIdentity,
  sections: ArticleSection[]
): NewsletterApprovalEmail {

  if (!validArticleSections(sections)) {

    throw new Error(
      "Newsletter article is incomplete or invalid."
    );
  }

  const approvalUrl =
    newsletterApprovalUrl(identity);

  const idempotencyKey =
    newsletterDeliveryKey(identity);

  const edition =
    `${identity.year} • Week ${identity.week}`;

  const subject =
    `Commissioner Approval Required | The Boys League HQ | ${edition}`;

  const headline =
    sections[0].title;

  const paragraphs =
    sections.map(section => {

      const body =
        escapeHtml(section.body)
          .replace(/\r?\n/g, "<br>");

      return `
        <p style="
          margin:0 0 20px;
          font-family:Georgia,serif;
          font-size:16px;
          line-height:1.75;
          color:#24312b;
        ">
          ${body}
        </p>
      `;
    }).join("");

  const html = `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport"
          content="width=device-width,initial-scale=1">
      </head>

      <body style="
        margin:0;
        padding:20px;
        background:#edf1ed;
        font-family:Arial,sans-serif;
      ">

        <table role="presentation"
          width="100%"
          cellspacing="0"
          cellpadding="0">

          <tr>
            <td align="center">

              <table role="presentation"
                width="100%"
                cellspacing="0"
                cellpadding="0"
                style="
                  max-width:680px;
                  background:#ffffff;
                  border:1px solid #d9e2db;
                ">

                <tr>
                  <td style="
                    background:#183b2c;
                    padding:24px;
                    color:#ffffff;
                  ">

                    <div style="
                      font-size:12px;
                      letter-spacing:2px;
                    ">
                      COMMISSIONER HQ
                    </div>

                    <h1 style="
                      margin:10px 0;
                      font-family:Georgia,serif;
                      font-size:30px;
                    ">
                      THE BOYS LEAGUE HQ
                    </h1>

                    <div>
                      ${escapeHtml(edition)}
                      • Weekly Edition
                    </div>

                  </td>
                </tr>

                <tr>
                  <td style="padding:24px;">

                    <h2 style="margin-top:0;">
                      Your newsletter is ready for review
                    </h2>

                    <p style="line-height:1.6;">
                      Review the weekly article below.
                      Open Commissioner HQ to make
                      edits, request revisions or approve
                      the saved edition.
                    </p>

                    <p style="margin:24px 0;">

                      <a href="${escapeHtml(approvalUrl)}"
                        style="
                          display:inline-block;
                          background:#183b2c;
                          color:#ffffff;
                          padding:14px 22px;
                          text-decoration:none;
                          font-weight:bold;
                          border-radius:5px;
                        ">
                        REVIEW NEWSLETTER
                      </a>

                    </p>

                    <p style="
                      color:#59665f;
                      font-size:12px;
                      line-height:1.5;
                    ">
                      This email does not publish
                      the newsletter. Commissioner
                      authentication and approval
                      are required.
                    </p>

                    <hr style="
                      border:0;
                      border-top:2px solid #183b2c;
                      margin:26px 0;
                    ">

                    <h2 style="
                      font-family:Georgia,serif;
                      font-size:26px;
                      margin-bottom:22px;
                    ">
                      ${escapeHtml(headline)}
                    </h2>

                    ${paragraphs}

                    <hr style="
                      border:0;
                      border-top:1px solid #d9e2db;
                    ">

                    <p style="
                      color:#59665f;
                      font-size:12px;
                      line-height:1.5;
                    ">
                      Draft revision:
                      ${escapeHtml(
                        identity.revision.slice(0,12)
                      )}
                      <br>
                      Commissioner review only.
                      Not a published edition.
                    </p>

                  </td>
                </tr>

              </table>

            </td>
          </tr>

        </table>

      </body>
    </html>
  `;

  const text = [
    "THE BOYS LEAGUE HQ",
    edition,
    "",
    "COMMISSIONER APPROVAL REQUIRED",
    "",
    "Review the saved newsletter:",
    approvalUrl,
    "",
    "Authentication and approval are required.",
    "",
    headline,
    "",
    ...sections.map(
      section => section.body
    ),
    "",
    `Draft revision: ${identity.revision}`,
    "Not a published edition.",
  ].join("\n\n");

  return {
    subject,
    html,
    text,
    idempotencyKey,
    approvalUrl,
  };
}
