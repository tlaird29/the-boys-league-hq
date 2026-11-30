import type {
  SeasonAward,
  AwardStatus,
} from "../../lib/season-award-types";

const STATUS_LABELS:
  Record<AwardStatus, string> = {
    "awaiting-data":
      "AWAITING VERIFIED DATA",

    "awaiting-season-completion":
      "SEASON RESULTS PENDING",

    "awaiting-review":
      "COMMISSIONER REVIEW PENDING",

    calculated:
      "STATISTICAL WINNER",

    approved:
      "COMMISSIONER APPROVED",
  };

export default function SeasonAwardCard({
  award,
}: {
  award: SeasonAward;
}) {
  const isShame =
    award.group === "shame";

  const isAnnualTrophy =
    award.id === "goat-of-year" ||
    award.id === "bum-of-year";

  const isTeamAward =
    isAnnualTrophy ||
    award.id === "champion" ||
    award.id === "highest-scoring-team" ||
    award.id === "performance-of-year" ||
    award.id === "worst-weekly-score" ||
    award.id === "last-place";

  const accent = isShame
    ? "#a43737"
    : "#197655";

  const hasRecipients =
    award.recipients.length > 0 &&
    (
      (
        award.method === "automatic" &&
        award.status === "calculated"
      ) ||
      (
        award.method === "review" &&
        award.status === "approved"
      )
    );

  return (
    <article
      data-award-id={award.id}
      data-award-status={award.status}
      style={{
        background: "#fdfbf5",
        color: "#14251f",
        border: "1px solid #d8d2c3",
        borderTop: `4px solid ${accent}`,
        borderRadius: 10,
        padding: 22,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            color: accent,
            fontSize: 10,
            fontWeight: 900,
            letterSpacing: 1,
          }}
        >
          {award.season} ANNUAL AWARDS
        </div>

        <div
          style={{
            fontSize: 9,
            fontWeight: 900,
            color: "#626b64",
            textAlign: "right",
          }}
        >
          {award.method === "automatic"
            ? "STATISTICAL"
            : "REVIEWED"}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          marginTop: 20,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            fontSize: 42,
            flexShrink: 0,
            background: isShame
              ? "#f7e5e2"
              : "#e4efe7",
            borderRadius: 10,
            width: 70,
            height: 70,
            display: "grid",
            placeItems: "center",
          }}
        >
          {award.icon}
        </div>

        <h3
          style={{
            fontFamily: "Georgia, serif",
            fontSize: 23,
            lineHeight: 1.15,
            margin: 0,
            overflowWrap: "anywhere",
          }}
        >
          {award.name}
        </h3>
      </div>

      <p
        style={{
          color: "#626b64",
          fontSize: 13,
          lineHeight: 1.8,
          margin: "18px 0",
          flexGrow: 1,
        }}
      >
        {award.description}
      </p>

      <div
        style={{
          alignSelf: "flex-start",
          background: hasRecipients
            ? isShame
              ? "#fbe9e9"
              : "#e3f5e9"
            : "#e9e7df",
          color: hasRecipients
            ? accent
            : "#555e57",
          borderRadius: 5,
          padding: "8px 10px",
          fontSize: 10,
          fontWeight: 900,
          letterSpacing: 0.4,
        }}
      >
        {STATUS_LABELS[award.status]}
      </div>

      {hasRecipients ? (
        <div style={{ marginTop: 18 }}>
          {award.recipients.length > 1 && (
            <div
              style={{
                color: accent,
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: 1,
                marginBottom: 12,
              }}
            >
              SHARED AWARD
            </div>
          )}

          {award.recipients.map(
            (recipient, index) => {
              const headline =
                isTeamAward
                  ? recipient.teamName
                  : recipient.playerName ??
                    recipient.managerName;

              const hasValue =
                typeof recipient.value ===
                  "number" &&
                Number.isFinite(
                  recipient.value
                );

              return (
                <div
                  key={
                    recipient.managerId +
                    ":" +
                    index
                  }
                  style={{
                    borderTop: "1px solid #d8d2c3",
                    padding: "18px 0 12px",
                  }}
                >
                  <div
                    style={{
                      color: accent,
                      fontFamily: "Georgia, serif",
                      fontSize: 27,
                      fontWeight: 900,
                      lineHeight: 1.2,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {headline}
                  </div>

                  {(isTeamAward ||
                    recipient.playerName) && (
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 800,
                        marginTop: 8,
                      }}
                    >
                      {recipient.managerName}
                    </div>
                  )}

                  {!isTeamAward && (
                    <div
                      style={{
                        color: "#626b64",
                        fontSize: 13,
                        marginTop: 6,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {recipient.teamName}
                    </div>
                  )}

                  {hasValue && (
                    <div
                      style={{
                        background: isShame
                          ? "#f7e5e2"
                          : "#e4efe7",
                        borderRadius: 8,
                        padding: 16,
                        marginTop: 16,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 36,
                          fontWeight: 900,
                          color: accent,
                          fontVariantNumeric:
                            "tabular-nums",
                        }}
                      >
                        {recipient.unit ===
                          "points"
                          ? recipient.value!.toFixed(2)
                          : recipient.value}
                      </div>

                      {recipient.unit && (
                        <div
                          style={{
                            fontSize: 10,
                            fontWeight: 900,
                            letterSpacing: 1,
                            marginTop: 5,
                          }}
                        >
                          {isAnnualTrophy
                            ? "REGULAR-SEASON TROPHIES"
                            : recipient.unit.toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}

                  {typeof recipient.week ===
                    "number" && (
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 900,
                        color: "#626b64",
                        marginTop: 10,
                      }}
                    >
                      WEEK {recipient.week}
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      ) : (
        <div
          style={{
            background: "#eeece4",
            border: "1px dashed #c6beac",
            borderRadius: 8,
            padding: 18,
            marginTop: 18,
          }}
        >
          <div
            style={{
              color: "#555e57",
              fontSize: 17,
              fontWeight: 900,
            }}
          >
            RECIPIENT PENDING
          </div>

          <p
            style={{
              color: "#626b64",
              fontSize: 12,
              lineHeight: 1.7,
              marginBottom: 0,
            }}
          >
            {award.status === "awaiting-review"
              ? "Supporting evidence and commissioner approval are required."
              : "Awaiting verified and authorized season results."}
          </p>
        </div>
      )}

      {hasRecipients && (
        <p
          style={{
            borderTop: "1px solid #d8d2c3",
            paddingTop: 12,
            color: "#626b64",
            fontSize: 11,
            lineHeight: 1.7,
            marginBottom: 0,
          }}
        >
          {award.method === "automatic"
            ? "Determined from verified statistical results."
            : "Approved through commissioner review."}
        </p>
      )}
    </article>
  );
}