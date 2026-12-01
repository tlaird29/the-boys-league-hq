import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { commissioner } from "../../../../lib/server-auth";
import {
  callbackUrl,
  db,
  encrypt,
} from "../../../../lib/yahoo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validState(
  expected: string | undefined,
  received: string | null
): boolean {
  if (!expected || !received) {
    return false;
  }

  if (
    !/^[a-f0-9]{64}$/.test(expected) ||
    !/^[a-f0-9]{64}$/.test(received)
  ) {
    return false;
  }

  const first = Buffer.from(expected, "utf8");
  const second = Buffer.from(received, "utf8");

  if (first.length !== second.length) {
    return false;
  }

  return timingSafeEqual(first, second);
}

export async function GET(request: NextRequest) {
  const siteUrl = new URL(
    "/commissioner/yahoo-status",
    request.url
  );

  const redirectWithStatus = (status: string) => {
    const url = new URL(siteUrl);

    url.searchParams.set("yahoo", status);

    const response = NextResponse.redirect(url);

    response.headers.set(
      "Cache-Control",
      "private, no-store"
    );

    response.headers.set(
      "Referrer-Policy",
      "no-referrer"
    );

    response.cookies.set(
      "yahoo_oauth_state",
      "",
      {
        httpOnly: true,
        secure:
          process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/yahoo",
        maxAge: 0,
      }
    );

    return response;
  };

  const user = await commissioner();

  if (!user) {
    return redirectWithStatus("sign_in_required");
  }

  const expectedState = request.cookies.get(
    "yahoo_oauth_state"
  )?.value;

  const receivedState =
    request.nextUrl.searchParams.get("state");

  if (!validState(expectedState, receivedState)) {
    return redirectWithStatus("invalid_state");
  }

  const yahooError =
    request.nextUrl.searchParams.get("error");

  if (yahooError) {
    return redirectWithStatus(
      "authorization_denied"
    );
  }

  const code =
    request.nextUrl.searchParams.get("code");

  if (!code || !code.trim()) {
    return redirectWithStatus("missing_code");
  }

  const clientId = process.env.YAHOO_CLIENT_ID;

  const clientSecret =
    process.env.YAHOO_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return redirectWithStatus(
      "missing_configuration"
    );
  }

  try {
    const tokenResponse = await fetch(
      "https://api.login.yahoo.com/oauth2/get_token",
      {
        method: "POST",

        headers: {
          Authorization:
            "Basic " +
            Buffer.from(
              `${clientId}:${clientSecret}`
            ).toString("base64"),

          "Content-Type":
            "application/x-www-form-urlencoded",

          Accept: "application/json",
        },

        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: callbackUrl(),
        }),

        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!tokenResponse.ok) {
      console.warn(
        "Yahoo OAuth token exchange rejected",
        {
          httpStatus: tokenResponse.status,
        }
      );

      return redirectWithStatus(
        "token_exchange_failed"
      );
    }

    const tokens = await tokenResponse.json();

    if (
      !tokens ||
      typeof tokens !== "object"
    ) {
      return redirectWithStatus("invalid_tokens");
    }

    const expiresIn = Number(tokens.expires_in);

    if (
      typeof tokens.access_token !== "string" ||
      !tokens.access_token.trim() ||
      typeof tokens.refresh_token !== "string" ||
      !tokens.refresh_token.trim() ||
      !Number.isFinite(expiresIn) ||
      expiresIn <= 0 ||
      expiresIn > 86400 * 365
    ) {
      return redirectWithStatus("invalid_tokens");
    }

    const updatedAt = new Date();

    const expiresAt = new Date(
      updatedAt.getTime() + expiresIn * 1000
    );

    const { error } = await db()
      .from("yahoo_connections")
      .upsert({
        user_id: user.id,

        access_token_encrypted:
          encrypt(tokens.access_token),

        refresh_token_encrypted:
          encrypt(tokens.refresh_token),

        expires_at: expiresAt.toISOString(),

        updated_at: updatedAt.toISOString(),
      });

    if (error) {
      console.warn(
        "Yahoo OAuth credential storage failed"
      );

      return redirectWithStatus("storage_failed");
    }

    return redirectWithStatus("connected");
  } catch {
    console.warn(
      "Yahoo OAuth callback could not be completed"
    );

    return redirectWithStatus("connection_failed");
  }
}