import type {
  ReactNode,
} from "react";

import BltiStatusPanel
  from "../components/blti-status-panel";

export default function TradeHubLayout({
  children,
}: {
  children: ReactNode;
}) {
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

          <a
            href="#blti-dashboard"
            style={{
              color: "#fffdf6",
              fontWeight: 800,
              textDecoration: "underline",
            }}
          >
            VIEW BLTI DASHBOARD ↓
          </a>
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
            textAlign: "center",
            marginTop: 20,
            fontSize: 12,
          }}
        >
          <a
            href="#trade-evaluator"
            style={{
              color: "#253027",
              fontWeight: 800,
              textDecoration: "underline",
            }}
          >
            ↑ RETURN TO DEMO TRADE EVALUATOR
          </a>
        </div>
      </div>
    </>
  );
}