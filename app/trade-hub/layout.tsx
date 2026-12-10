import type { ReactNode } from "react";

import Link from "next/link";

import BltiStatusPanel
  from "../components/blti-status-panel";

export default function TradeHubLayout({
  children,
}: {
  children: ReactNode;
}) {
  const linkStyle = {
    color: "#fffdf6",
    fontWeight: 800,
    textDecoration: "underline",
  } as const;

  return (
    <>
      <nav
        aria-label="Trade Hub navigation"
        style={{
          maxWidth: 1100,
          margin: "18px auto 0",
          padding: "0 18px",
        }}
      >
        <div
          style={{
            background: "#243026",
            color: "#fffdf6",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: "12px 16px",
            fontSize: 12,
          }}
        >
          <strong style={{ letterSpacing: 1 }}>
            THE TRADE HUB
            {" · "}
            BLTI
          </strong>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 18,
            }}
          >
            <Link
              href="/trade-hub"
              style={linkStyle}
            >
              TRADE EVALUATOR
            </Link>

            <Link
              href="/trade-hub/players"
              style={linkStyle}
            >
              NFL PLAYER DATABASE
            </Link>

            <Link
              href="/trade-hub/teams"
              style={linkStyle}
            >
              TEAM TRADE LAB
            </Link>

            <a
              href="#blti-dashboard"
              style={linkStyle}
            >
              BLTI STATUS ↓
            </a>
          </div>
        </div>

        <div
          style={{
            background: "#f8f5eb",
            border: "1px solid #c9c6ba",
            padding: "12px 16px",
            fontSize: 12,
            lineHeight: 1.6,
            color: "#253027",
          }}
        >
          <strong>PRE-PRODUCTION MODE:</strong>
          {" "}
          Official trade rulings remain disabled.
          The primary team evaluator requires verified
          current-season valuations and league
          roster information. The standalone NFL
          player database and experimental Team
          Trade Lab do not require Yahoo connectivity.
          Team Trade Lab rosters are manually assigned
          and are not verified league rosters.
        </div>
      </nav>

      <div id="trade-evaluator">
        {children}
      </div>

      <div
        id="blti-dashboard"
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: "0 18px 60px",
          scrollMarginTop: 24,
        }}
      >
        <BltiStatusPanel />

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 20,
            marginTop: 20,
            fontSize: 12,
          }}
        >
          <Link
            href="/trade-hub#trade-evaluator"
            style={{
              color: "#253027",
              fontWeight: 800,
              textDecoration: "underline",
            }}
          >
            ↑ RETURN TO TRADE EVALUATOR
          </Link>

          <Link
            href="/trade-hub/sandbox"
            style={{
              color: "#706b60",
              fontSize: 11,
              textDecoration: "underline",
            }}
          >
            Development test sandbox
            (fictional data)
          </Link>
        </div>
      </div>
    </>
  );
}