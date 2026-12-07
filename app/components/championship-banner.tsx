
export type Championship = {
  year: number;
  teamName: string | null;
  managerName: string | null;
};

export default function ChampionshipBanner({
  championship,
}: {
  championship: Championship;
}) {
  const { year, teamName, managerName } =
    championship;

  const dark = year % 2 === 0;

  const colors = {
    fabric: dark ? "#14251f" : "#b4ead9",
    fabricLight: dark ? "#315b47" : "#e1f8ef",
    fabricDark: dark ? "#091b13" : "#7eae9c",
    text: dark ? "#f5f7f5" : "#14251f",
    accent: dark ? "#48d6a8" : "#205b46",
    gold: dark ? "#e3c77d" : "#88703b",
  };

  const confirmed = Boolean(
    teamName && managerName
  );

  return (
    <article
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 260,
        paddingTop: 44,
        filter:
          "drop-shadow(5px 15px 12px #0009)",
      }}
      aria-label={`${year} ${
        confirmed
          ? `${teamName}, ${managerName}`
          : "championship pending verification"
      }`}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: "18%",
          width: 3,
          height: 50,
          background:
            "linear-gradient(90deg,#343c38,#b3bdb7,#555f58)",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 0,
          right: "18%",
          width: 3,
          height: 50,
          background:
            "linear-gradient(90deg,#343c38,#b3bdb7,#555f58)",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 40,
          left: "-2%",
          width: "104%",
          height: 9,
          borderRadius: 5,
          background:
            "linear-gradient(180deg,#d6ddd7,#7a8780,#303a34)",
          boxShadow: "0 3px 6px #0009",
          zIndex: 2,
        }}
      />

      <div
        style={{
          position: "relative",
          aspectRatio: "0.59",
          clipPath:
            "polygon(0 0,100% 0,100% 83%,50% 100%,0 83%)",
          background: colors.gold,
          padding: 4,
        }}
      >
        <div
          style={{
            height: "100%",
            position: "relative",
            clipPath:
              "polygon(0 0,100% 0,100% 83%,50% 100%,0 83%)",
            background: `
              repeating-linear-gradient(
                90deg,
                transparent 0px,
                transparent 2px,
                #00000008 3px
              ),
              linear-gradient(
                90deg,
                ${colors.fabricDark},
                ${colors.fabricLight} 18%,
                ${colors.fabric} 38%,
                ${colors.fabricLight} 67%,
                ${colors.fabricDark}
              )
            `,
            color: colors.text,
            textAlign: "center",
            padding: "9% 7% 20%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <svg
            viewBox="0 0 200 340"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
          >
            <path
              d="M9 9 H191 V277 L100 329 L9 277 Z"
              fill="none"
              stroke={colors.gold}
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          </svg>

          <div
            style={{
              fontFamily:
                "'Barlow Condensed', Impact, sans-serif",
              fontWeight: 900,
              fontSize: "clamp(24px, 3vw, 40px)",
              letterSpacing: 1,
              lineHeight: 1,
              color: colors.accent,
            }}
          >
            THE BOYS
          </div>

          <div
            style={{
              fontSize: 8,
              fontWeight: 800,
              letterSpacing: 2,
              marginTop: 5,
            }}
          >
            EST. 2020
          </div>

          <div
            style={{
              height: 2,
              width: "85%",
              background: colors.gold,
              margin: "12px 0",
            }}
          />

          <div
            style={{
              fontFamily:
                "'Barlow Condensed', Impact, sans-serif",
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: 1,
              lineHeight: 1,
            }}
          >
            LEAGUE
            <br />
            CHAMPION
          </div>

          <div
            style={{
              fontFamily:
                "'Barlow Condensed', Impact, sans-serif",
              fontSize: "clamp(44px, 6vw, 76px)",
              fontWeight: 900,
              lineHeight: 1.1,
              margin: "8px 0",
              textShadow: dark
                ? "2px 3px 0 #0005"
                : "1px 2px 0 #ffffff55",
            }}
          >
            {year}
          </div>

          <div
            style={{
              width: "45%",
              height: 1,
              background: colors.gold,
              marginBottom: 12,
            }}
          />

          <div
            style={{
              fontFamily:
                "'Barlow Condensed', Impact, sans-serif",
              fontWeight: 800,
              fontSize: 20,
              lineHeight: 1.05,
              textTransform: "uppercase",
              overflowWrap: "anywhere",
              width: "100%",
            }}
          >
            {teamName ??
              "AWAITING VERIFICATION"}
          </div>

          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              marginTop: 8,
              color: colors.text,
              overflowWrap: "anywhere",
              width: "100%",
            }}
          >
            {managerName ??
              "Champion not confirmed"}
          </div>

          <div
            style={{
              marginTop: "auto",
              paddingTop: 10,
              fontSize: 22,
              color: colors.gold,
            }}
          >
            {confirmed ? "★" : "☆"}
          </div>
        </div>
      </div>
    </article>
  );
}
