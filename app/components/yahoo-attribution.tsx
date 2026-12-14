
import {
  YAHOO_ATTRIBUTION,
} from "../../lib/yahoo-attribution-policy";

export default function YahooAttribution() {
  return (
    <footer
      aria-label="Fantasy data attribution"
      style={{
        width: "100%",
        boxSizing: "border-box",
        background: "#09251d",
        borderTop: "1px solid #33594b",
        padding: "28px 16px",
        textAlign: "center",
        color: "#ffffff",
      }}
    >
      <div
        style={{
          color: "#a9e5ce",
          fontSize: "18px",
          fontWeight: 900,
          letterSpacing: "2px",
        }}
      >
        THE BOYS LEAGUE HQ
      </div>

      <div
        style={{
          marginTop: "6px",
          fontSize: "11px",
          letterSpacing: "1.5px",
          opacity: 0.8,
        }}
      >
        EST. 2020 • ICE TF UP!
      </div>

      <div
        style={{
          maxWidth: "420px",
          margin: "18px auto",
          borderTop: "1px solid #33594b",
        }}
      />

      <a
        href={YAHOO_ATTRIBUTION.providerUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit Yahoo Fantasy"
        style={{
          display: "inline-block",
          background: "#ffffff",
          padding: "16px 24px",
          margin: "4px auto 14px",
          textDecoration: "none",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={YAHOO_ATTRIBUTION.officialLogoUrl}
          alt={YAHOO_ATTRIBUTION.officialLogoAlt}
          style={{
            display: "block",
            width: "180px",
            maxWidth: "100%",
            height: "auto",
            objectFit: "contain",
          }}
        />
      </a>

      <div>
        <a
          href={YAHOO_ATTRIBUTION.providerUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: "#ffffff",
            fontSize: "13px",
            textDecoration: "underline",
            textUnderlineOffset: "3px",
          }}
        >
          {YAHOO_ATTRIBUTION.attributionText}
        </a>
      </div>

      <div
        style={{
          maxWidth: "520px",
          margin: "10px auto 0",
          fontSize: "11px",
          lineHeight: 1.6,
          opacity: 0.75,
        }}
      >
        {YAHOO_ATTRIBUTION.independenceNotice}
      </div>
    </footer>
  );
}
