
import Link from "next/link";

export default function MemberTradeNavigation() {
  return (
    <section
      aria-label="Trade evaluation instructions"
      style={{
        border: "1px solid #c9bea9",
        background: "#f6f4e9",
        color: "#243026",
        padding: "16px 20px",
        marginBottom: 20,
        fontFamily: "Georgia, serif",
      }}
    >
      <h2
        style={{
          fontSize: 18,
          margin: "0 0 10px",
          letterSpacing: 0.5,
        }}
      >
        EVALUATE A TRADE
      </h2>

      <p
        style={{
          margin: "0 0 12px",
          lineHeight: 1.6,
        }}
      >
        Select two league teams, choose the
        players each team would send, and
        evaluate the proposed trade.
      </p>

      <p
        style={{
          margin: "0 0 12px",
          lineHeight: 1.6,
        }}
      >
        Player grades, adjusted package
        values, the 25-point trade limit,
        lineup impact, Good Faith analysis
        and suggested alternatives are
        available within the evaluator
        when verified data is available.
      </p>

      <Link
        href="/trade-hub"
        style={{
          color: "#243026",
          fontWeight: 700,
          textDecoration: "underline",
        }}
      >
        Open Trade Evaluator
      </Link>
    </section>
  );
}
