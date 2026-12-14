
import type { ReactNode } from "react";
import Link from "next/link";

export default function TradeHubLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div>
      <section
        style={{
          margin: "24px 24px 0",
          border: "1px solid #c9c9bb",
          background: "#f6f4e9",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <nav
          aria-label="Trade Hub navigation"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
            padding: "16px 22px",
            background: "#243026",
            color: "#ffffff",
            fontWeight: 800,
            fontSize: 16,
          }}
        >
          <span
            style={{
              letterSpacing: 1,
            }}
          >
            THE TRADE HUB · BLTI
          </span>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 24,
            }}
          >
            <Link
              href="/trade-hub"
              style={{
                color: "#ffffff",
                textDecoration: "underline",
              }}
            >
              TRADE EVALUATOR
            </Link>

            <Link
              href="/trade-hub#player-database"
              style={{
                color: "#ffffff",
                textDecoration: "underline",
              }}
            >
              NFL PLAYER DATABASE
            </Link>
          </div>
        </nav>

        <div
          style={{
            padding: "16px 22px",
            color: "#243026",
            fontSize: 16,
            lineHeight: 1.65,
          }}
        >
          <strong>PRE-PRODUCTION MODE:</strong>{" "}
          Official trade rulings remain disabled
          until verified current-season valuations
          and league rosters are available.
          All trade evaluation tools will be
          available directly on the Trade
          Evaluator page.
        </div>
      </section>

      {children}
    </div>
  );
}
