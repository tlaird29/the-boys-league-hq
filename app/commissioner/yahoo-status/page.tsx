import Link from "next/link";
import { createHash } from "node:crypto";
import { commissioner } from "../../../lib/server-auth";
import {
  db,
  yahooAccessToken,
  callbackUrl,
} from "../../../lib/yahoo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type EndpointResult = {
  name: string;
  status: number | null;
  passed: boolean;
  diagnostic: string;
};

type ConnectionStatus = {
  connected: boolean;
  tokenValid: boolean;
  expiresAt: string | null;
  updatedAt: string | null;
  message: string;
  endpoints: EndpointResult[];
};

const ENDPOINTS = [
  {
    name: "NFL game metadata",
    path: "game/nfl",
  },
  {
    name: "Authenticated Yahoo user",
    path: "users;use_login=1",
  },
  {
    name: "NFL league discovery",
    path: "users;use_login=1/games;game_keys=nfl/leagues",
  },
] as const;

const CALLBACK_MESSAGES: Record<string, string> = {
  connected:
    "Yahoo authorization succeeded and new tokens were saved.",
  sign_in_required:
    "Your commissioner session expired. Sign in and try again.",
  invalid_state:
    "OAuth session verification failed. Start a new connection.",
  authorization_denied:
    "Yahoo authorization was denied.",
  missing_code:
    "Yahoo did not return an authorization code.",
  missing_configuration:
    "Yahoo application configuration is incomplete.",
  token_exchange_failed:
    "Yahoo rejected the authorization code exchange.",
  invalid_tokens:
    "Yahoo returned an incomplete token response.",
  storage_failed:
    "The new Yahoo connection could not be saved.",
  connection_failed:
    "The Yahoo authorization process failed.",
};

function applicationFingerprint() {
  const clientId = process.env.YAHOO_CLIENT_ID;

  if (!clientId) {
    return "NOT CONFIGURED";
  }

  return createHash("sha256")
    .update(clientId)
    .digest("hex")
    .slice(0, 12);
}

function applicationSuffix() {
  const clientId = process.env.YAHOO_CLIENT_ID;

  if (!clientId || clientId.length < 8) {
    return "Unavailable";
  }

  return clientId.slice(-6);
}

function configuredCallback() {
  try {
    const url = new URL(callbackUrl());

    return `${url.origin}${url.pathname}`;
  } catch {
    return "Not configured";
  }
}

function classifyYahooError(
  status: number,
  body: string
): string {
  const normalized = body.toLowerCase();

  if (
    normalized.includes("insufficient_scope") ||
    normalized.includes("insufficient scope")
  ) {
    return "Yahoo reports insufficient OAuth permissions.";
  }

  if (
    normalized.includes("not authorized") ||
    normalized.includes("unauthorized") ||
    normalized.includes("not permitted")
  ) {
    return "Yahoo reports that the request is not authorized.";
  }

  if (
    normalized.includes("invalid_token") ||
    normalized.includes("invalid token")
  ) {
    return "Yahoo reports an invalid access token.";
  }

  if (
    normalized.includes("expired_token") ||
    normalized.includes("token expired")
  ) {
    return "Yahoo reports an expired access token.";
  }

  if (
    normalized.includes("application") &&
    normalized.includes("permission")
  ) {
    return "Yahoo reports an application permission problem.";
  }

  if (status === 401) {
    return "Yahoo rejected authentication.";
  }

  if (status === 403) {
    return (
      "Yahoo denied access. Application authorization, " +
      "OAuth permissions or provider restrictions may be responsible."
    );
  }

  if (status === 429) {
    return "Yahoo rate limit reached. Try again later.";
  }

  if (status >= 500) {
    return "Yahoo reported a server-side error.";
  }

  return `Yahoo returned HTTP ${status}.`;
}

async function testEndpoint(
  token: string,
  name: string,
  path: string
): Promise<EndpointResult> {
  try {
    const response = await fetch(
      `https://fantasysports.yahooapis.com/fantasy/v2/${path}?format=json`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      const body = await response.text();

      return {
        name,
        status: response.status,
        passed: false,
        diagnostic: classifyYahooError(
          response.status,
          body.slice(0, 16000)
        ),
      };
    }

    const payload = await response.json();

    const valid =
      payload !== null &&
      typeof payload === "object" &&
      "fantasy_content" in payload;

    return {
      name,
      status: response.status,
      passed: valid,
      diagnostic: valid
        ? "Yahoo returned a valid Fantasy Sports API response."
        : "Yahoo returned an unexpected response format.",
    };
  } catch {
    return {
      name,
      status: null,
      passed: false,
      diagnostic:
        "Request could not be completed. Network or provider failure.",
    };
  }
}

async function checkYahooConnection(
  userId: string
): Promise<ConnectionStatus> {
  const result: ConnectionStatus = {
    connected: false,
    tokenValid: false,
    expiresAt: null,
    updatedAt: null,
    message: "Yahoo has not been connected yet.",
    endpoints: [],
  };

  try {
    const { data, error } = await db()
      .from("yahoo_connections")
      .select("expires_at,updated_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      result.message =
        "Could not inspect the saved Yahoo connection.";

      return result;
    }

    if (!data) {
      return result;
    }

    result.connected = true;
    result.expiresAt = data.expires_at;
    result.updatedAt = data.updated_at;

    let token: string;

    try {
      token = await yahooAccessToken(userId);
      result.tokenValid = true;
    } catch {
      result.message =
        "The stored Yahoo token could not be retrieved or refreshed. " +
        "Reauthorization may be required.";

      return result;
    }

    const refreshed = await db()
      .from("yahoo_connections")
      .select("expires_at,updated_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (refreshed.data) {
      result.expiresAt = refreshed.data.expires_at;
      result.updatedAt = refreshed.data.updated_at;
    }

    for (const endpoint of ENDPOINTS) {
      const response = await testEndpoint(
        token,
        endpoint.name,
        endpoint.path
      );

      result.endpoints.push(response);

      if (response.status === 429) {
        break;
      }
    }

    const passed = result.endpoints.filter(
      (endpoint) => endpoint.passed
    ).length;

    if (passed === ENDPOINTS.length) {
      result.message =
        "All Yahoo Fantasy Sports API diagnostic requests succeeded.";
    } else if (passed > 0) {
      result.message =
        "Partial Yahoo API access detected. Review the individual endpoints.";
    } else {
      result.message =
        "Yahoo OAuth credentials are available, but Fantasy Sports API " +
        "access has not been verified.";
    }

    return result;
  } catch {
    result.message =
      "The connection check could not be completed.";

    return result;
  }
}

function StatusRow({
  label,
  ready,
}: {
  label: string;
  ready: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 16,
        padding: "14px 0",
        borderBottom:
          "1px solid rgba(128,128,128,0.25)",
      }}
    >
      <strong>{label}</strong>

      <span
        style={{
          color: ready ? "#16834b" : "#a16207",
          fontWeight: 700,
        }}
      >
        {ready ? "PASS" : "NOT READY"}
      </span>
    </div>
  );
}

export default async function YahooStatusPage({
  searchParams,
}: {
  searchParams: Promise<{
    yahoo?: string;
  }>;
}) {
  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <div className="kicker">
          THE BOYS • COMMISSIONER
        </div>

        <h1>COMMISSIONER LOGIN REQUIRED</h1>

        <Link href="/login" className="button">
          SIGN IN
        </Link>
      </main>
    );
  }

  const params = await searchParams;
  const callbackStatus =
    typeof params.yahoo === "string"
      ? params.yahoo
      : "";

  const callbackMessage =
    Object.prototype.hasOwnProperty.call(
      CALLBACK_MESSAGES,
      callbackStatus
    )
      ? CALLBACK_MESSAGES[callbackStatus]
      : null;

  const status = await checkYahooConnection(user.id);

  const apiReady =
    status.endpoints.length === ENDPOINTS.length &&
    status.endpoints.every(
      (endpoint) => endpoint.passed
    );

  return (
    <main className="shell">
      <div className="kicker">
        THE BOYS • YAHOO INTEGRATION
      </div>

      <h1>YAHOO CONNECTION CHECK</h1>

      <p className="muted">
        Private OAuth and Fantasy Sports API diagnostics
        for the commissioner.
      </p>

      {callbackMessage && (
        <section
          className="card"
          style={{
            marginTop: 24,
            borderLeft:
              callbackStatus === "connected"
                ? "5px solid #16a34a"
                : "5px solid #dc2626",
          }}
        >
          <h2>AUTHORIZATION RESULT</h2>

          <p>{callbackMessage}</p>

          <p className="muted">
            Callback status: {callbackStatus}
          </p>
        </section>
      )}

      <section
        className="card"
        style={{ marginTop: 24 }}
      >
        <h2>CONNECTION STATUS</h2>

        <StatusRow
          label="Yahoo account connected"
          ready={status.connected}
        />

        <StatusRow
          label="Yahoo access token available"
          ready={status.tokenValid}
        />

        <StatusRow
          label="Fantasy API responding"
          ready={apiReady}
        />

        <div style={{ marginTop: 24 }}>
          <div className="label">
            DIAGNOSTIC RESULT
          </div>

          <p>{status.message}</p>
        </div>

        <p className="muted">
          Last token storage update:{" "}
          {status.updatedAt
            ? new Date(
                status.updatedAt
              ).toISOString()
            : "Unavailable"}
        </p>

        <p className="muted">
          Stored token expiry:{" "}
          {status.expiresAt
            ? new Date(
                status.expiresAt
              ).toISOString()
            : "Unavailable"}
        </p>
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>DEPLOYED APPLICATION</h2>

        <p>
          <strong>Client ID ending:</strong>{" "}
          {applicationSuffix()}
        </p>

        <p>
          <strong>Application fingerprint:</strong>{" "}
          {applicationFingerprint()}
        </p>

        <p style={{ overflowWrap: "anywhere" }}>
          <strong>Redirect URI:</strong>{" "}
          {configuredCallback()}
        </p>

        <StatusRow
          label="Client ID configured"
          ready={Boolean(process.env.YAHOO_CLIENT_ID)}
        />

        <StatusRow
          label="Client Secret configured"
          ready={Boolean(
            process.env.YAHOO_CLIENT_SECRET
          )}
        />

        <p className="muted">
          Compare the Client ID ending with the approved
          application in Yahoo Developer Portal.
          Full credentials are never displayed.
        </p>
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>FANTASY API ENDPOINT TESTS</h2>

        {status.endpoints.length === 0 && (
          <p className="muted">
            No API requests were performed because
            a usable access token was unavailable.
          </p>
        )}

        {status.endpoints.map((endpoint) => (
          <div
            key={endpoint.name}
            style={{
              padding: "18px 0",
              borderBottom:
                "1px solid rgba(128,128,128,0.25)",
            }}
          >
            <StatusRow
              label={endpoint.name}
              ready={endpoint.passed}
            />

            <p>
              HTTP status:{" "}
              {endpoint.status ?? "Unavailable"}
            </p>

            <p className="muted">
              {endpoint.diagnostic}
            </p>
          </div>
        ))}

        <p className="muted">
          Provider responses are classified into safe
          diagnostic messages. Raw responses, tokens,
          authorization codes and secrets are not displayed.
        </p>
      </section>

      <section
        className="card"
        style={{ marginTop: 20 }}
      >
        <h2>IMPORT SAFETY</h2>

        <p className="muted">
          This page performs read-only Fantasy Sports
          API requests. OAuth tokens may be refreshed
          and securely stored when required.
        </p>

        <p className="muted">
          Historical imports, official trade rulings,
          newsletter publication and paid AI requests
          remain disabled by this diagnostic process.
        </p>

        <p className="muted">
          A successful token check does not prove
          Fantasy Sports permissions or confirm which
          application originally issued a stored token.
        </p>
      </section>

      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginTop: 24,
        }}
      >
        <Link
          className="button"
          href="/commissioner"
        >
          BACK TO COMMISSIONER HQ
        </Link>

        <Link
          className="button"
          href="/api/yahoo/connect"
          prefetch={false}
        >
          CONNECT YAHOO
        </Link>

        <Link
          className="button"
          href="/commissioner/yahoo-leagues"
          prefetch={false}
        >
          LEAGUE DISCOVERY
        </Link>
      </div>
    </main>
  );
}