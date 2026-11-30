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
          <strong
            style={{
              letterSpacing: 1,
            }}
          >
            THE TRADE HUB
            {" · "}
            DEMONSTRATION MODE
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
              DEMO EVALUATOR
            </Link>

            <Link
              href="/trade-hub/sandbox"
              style={linkStyle}
            >
              BLTI TEST SANDBOX
            </Link>

            <a
              href="#blti-dashboard"
              style={linkStyle}
            >
              VIEW BLTI DASHBOARD ↓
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
          <strong>
            PRE-PRODUCTION MODE:
          </strong>
          {" "}
          Live BLTI valuations and official trade
          rulings are unavailable. The BLTI sandbox
          uses fictional players and simulated values.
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
            ↑ RETURN TO DEMO TRADE EVALUATOR
          </Link>

          <Link
            href="/trade-hub/sandbox"
            style={{
              color: "#253027",
              fontWeight: 800,
              textDecoration: "underline",
            }}
          >
            OPEN FICTIONAL BLTI SANDBOX
          </Link>
        </div>
      </div>
    </>
  );
}