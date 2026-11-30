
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
        href="https://fantasy.yahoo.com/"
        target="_blank"
        rel="noopener noreferrer"
        style={{
          color: "#ffffff",
          fontSize: "13px",
          textDecoration: "underline",
          textUnderlineOffset: "3px",
        }}
      >
        Fantasy data provided by Yahoo Fantasy
      </a>
    </footer>
  );
}
