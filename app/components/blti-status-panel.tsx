"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  CSSProperties,
} from "react";

type BltiStatus = {
  success: boolean;

  system: string;

  mode: string;

  availability: string;

  formulaVersion: string;

  tradePolicyVersion: string;

  league: {
    teams: number;
    format: string;
    receptionPoints: number;
    passingTouchdownPoints: number;
    maximumTradeGap: number;
    maximumPlayersPerSide: number;
    surplusPlayerDiscount: number;
  };

  freshnessPolicy: {
    freshMarketAgeHours: number;
    maximumFallbackAgeHours: number;
    maximumStatisticalWeekLag: number;
  };

  infrastructure: {
    normalizationImplemented: boolean;
    refreshImplemented: boolean;
    fallbackImplemented: boolean;
    storageSchemaImplemented: boolean;
    experimentalEvaluatorImplemented: boolean;
    refreshSchedule: string;
    refreshEnabled: boolean;
    automaticStorageEnabled: boolean;
  };

  production: {
    sourceAccessAuthorized: boolean;
    retentionAuthorized: boolean;
    historicalCalibrationVerified: boolean;
    playerAvailabilityVerified: boolean;
    projectionsVerified: boolean;
    snapshotReaderImplemented: boolean;
    liveValuationsAvailable: boolean;
    experimentalEvaluationAvailable: boolean;
    officialRulingsEnabled: boolean;
  };

  snapshot: unknown;

  message: string;

  issues: string[];
};

const colors = {
  ink: "#253027",
  paper: "#fffdf6",
  muted: "#6c675e",
  border: "#c9bea9",
  green: "#197a40",
  amber: "#986522",
  red: "#b02d2d",
  cream: "#f4eee3",
};

const panel: CSSProperties = {
  background: colors.paper,
  border: `1px solid ${colors.border}`,
  padding: 18,
};

const grid: CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit,minmax(min(100%,210px),1fr))",
  gap: 12,
};

const button: CSSProperties = {
  background: colors.ink,
  color: colors.paper,
  border: 0,
  padding: "10px 14px",
  fontSize: 12,
  fontWeight: 800,
  cursor: "pointer",
};

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function hasBooleanFields(
  value: unknown,
  fields: readonly string[]
): boolean {
  return (
    isRecord(value) &&
    fields.every(
      field =>
        typeof value[field] === "boolean"
    )
  );
}

function hasNumberFields(
  value: unknown,
  fields: readonly string[]
): boolean {
  return (
    isRecord(value) &&
    fields.every(
      field =>
        typeof value[field] === "number" &&
        Number.isFinite(value[field]) &&
        Number(value[field]) >= 0
    )
  );
}

function isBltiStatus(
  value: unknown
): value is BltiStatus {
  if (!isRecord(value)) {
    return false;
  }

  return (
    value.success === true &&

    typeof value.system === "string" &&

    typeof value.mode === "string" &&

    typeof value.availability === "string" &&

    typeof value.formulaVersion === "string" &&

    typeof value.tradePolicyVersion === "string" &&

    typeof value.message === "string" &&

    Array.isArray(value.issues) &&

    value.issues.every(
      issue => typeof issue === "string"
    ) &&

    isRecord(value.league) &&

    typeof value.league.format === "string" &&

    hasNumberFields(
      value.league,
      [
        "teams",
        "receptionPoints",
        "passingTouchdownPoints",
        "maximumTradeGap",
        "maximumPlayersPerSide",
        "surplusPlayerDiscount",
      ]
    ) &&

    hasNumberFields(
      value.freshnessPolicy,
      [
        "freshMarketAgeHours",
        "maximumFallbackAgeHours",
        "maximumStatisticalWeekLag",
      ]
    ) &&

    isRecord(value.infrastructure) &&

    typeof value.infrastructure.refreshSchedule
      === "string" &&

    hasBooleanFields(
      value.infrastructure,
      [
        "normalizationImplemented",
        "refreshImplemented",
        "fallbackImplemented",
        "storageSchemaImplemented",
        "experimentalEvaluatorImplemented",
        "refreshEnabled",
        "automaticStorageEnabled",
      ]
    ) &&

    hasBooleanFields(
      value.production,
      [
        "sourceAccessAuthorized",
        "retentionAuthorized",
        "historicalCalibrationVerified",
        "playerAvailabilityVerified",
        "projectionsVerified",
        "snapshotReaderImplemented",
        "liveValuationsAvailable",
        "experimentalEvaluationAvailable",
        "officialRulingsEnabled",
      ]
    ) &&

    "snapshot" in value
  );
}

function StatusRow({
  label,
  complete,
  positiveLabel = "IMPLEMENTED",
  negativeLabel = "PENDING",
}: {
  label: string;
  complete: boolean;
  positiveLabel?: string;
  negativeLabel?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        padding: "9px 0",
        borderBottom:
          `1px solid ${colors.border}`,
        fontSize: 13,
      }}
    >
      <span>{label}</span>

      <strong
        style={{
          color: complete
            ? colors.green
            : colors.amber,
          fontSize: 10,
          textAlign: "right",
          letterSpacing: 0.5,
        }}
      >
        {complete
          ? positiveLabel
          : negativeLabel}
      </strong>
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div
      style={{
        background: colors.cream,
        padding: 14,
        borderTop:
          `3px solid ${colors.ink}`,
      }}
    >
      <div
        style={{
          fontSize: 10,
          letterSpacing: 1.2,
          fontWeight: 800,
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontFamily: "Georgia,serif",
          fontSize: 30,
          fontWeight: 800,
          margin: "8px 0",
        }}
      >
        {value}
      </div>

      <div
        style={{
          fontSize: 12,
          color: colors.muted,
          lineHeight: 1.5,
        }}
      >
        {detail}
      </div>
    </div>
  );
}

export default function BltiStatusPanel() {
  const [status, setStatus] =
    useState<BltiStatus | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [checkedAt, setCheckedAt] =
    useState<string | null>(null);

  const [showDetails, setShowDetails] =
    useState(false);

  const controllerRef =
    useRef<AbortController | null>(null);

  const requestIdRef =
    useRef(0);

  const loadStatus = useCallback(
    async () => {
      controllerRef.current?.abort();

      const controller =
        new AbortController();

      controllerRef.current =
        controller;

      const requestId =
        ++requestIdRef.current;

      setLoading(true);
      setError(null);
      setStatus(null);
      setCheckedAt(null);

      const timeout = setTimeout(
        () => controller.abort(),
        10000
      );

      try {
        const response = await fetch(
          "/api/trade-hub/blti/status",
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            "Status endpoint unavailable."
          );
        }

        const data: unknown =
          await response.json();

        if (!isBltiStatus(data)) {
          throw new Error(
            "Invalid BLTI status response."
          );
        }

        if (
          requestId !== requestIdRef.current
        ) {
          return;
        }

        setStatus(data);

        setCheckedAt(
          new Date().toLocaleString()
        );
      } catch {
        if (
          requestId !== requestIdRef.current
        ) {
          return;
        }

        setStatus(null);

        setError(
          "Unable to verify the BLTI system. " +
          "Live valuations remain unavailable."
        );
      } finally {
        clearTimeout(timeout);

        if (
          requestId === requestIdRef.current
        ) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadStatus();

    return () => {
      requestIdRef.current++;
      controllerRef.current?.abort();
    };
  }, [loadStatus]);

  const infrastructureChecks =
    status
      ? [
          {
            label: "BLTI normalization",
            complete:
              status.infrastructure
                .normalizationImplemented,
          },
          {
            label: "Scheduled refresh engine",
            complete:
              status.infrastructure
                .refreshImplemented,
          },
          {
            label: "Data fallback protection",
            complete:
              status.infrastructure
                .fallbackImplemented,
          },
          {
            label: "Permanent storage schema",
            complete:
              status.infrastructure
                .storageSchemaImplemented,
          },
          {
            label: "Experimental trade evaluator",
            complete:
              status.infrastructure
                .experimentalEvaluatorImplemented,
          },
        ]
      : [];

  const productionChecks =
    status
      ? [
          {
            label: "Provider access authorization",
            complete:
              status.production
                .sourceAccessAuthorized,
          },
          {
            label: "Historical retention permission",
            complete:
              status.production
                .retentionAuthorized,
          },
          {
            label: "Historical trade calibration",
            complete:
              status.production
                .historicalCalibrationVerified,
          },
          {
            label: "Player availability verification",
            complete:
              status.production
                .playerAvailabilityVerified,
          },
          {
            label: "Verified future projections",
            complete:
              status.production
                .projectionsVerified,
          },
          {
            label: "Production snapshot retrieval",
            complete:
              status.production
                .snapshotReaderImplemented,
          },
        ]
      : [];

  const completedInfrastructure =
    infrastructureChecks.filter(
      check => check.complete
    ).length;

  const completedProduction =
    productionChecks.filter(
      check => check.complete
    ).length;

  return (
    <section
      aria-labelledby="blti-dashboard-heading"
      style={{
        ...panel,
        borderTop:
          `5px double ${colors.ink}`,
        color: colors.ink,
        lineHeight: 1.6,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 2.5,
            }}
          >
            THE BOYS LEAGUE HQ
            {" · "}
            TRADE INTELLIGENCE
          </div>

          <h2
            id="blti-dashboard-heading"
            style={{
              fontFamily: "Georgia,serif",
              fontSize:
                "clamp(24px,5vw,38px)",
              margin: "5px 0",
            }}
          >
            THE BOYS LEAGUE TRADE INDEX
          </h2>

          <p
            style={{
              fontFamily: "Georgia,serif",
              fontStyle: "italic",
              margin: 0,
            }}
          >
            League-specific valuations.
            Better-informed negotiations.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadStatus()}
          style={{
            ...button,
            opacity: loading ? 0.6 : 1,
          }}
        >
          {loading
            ? "CHECKING STATUS..."
            : "REFRESH STATUS"}
        </button>
      </div>

      <div
        aria-live="polite"
        style={{
          background: "#fff0c9",
          border: "1px solid #b39550",
          padding: 14,
          marginTop: 18,
        }}
      >
        <strong
          style={{
            fontSize: 13,
            letterSpacing: 0.5,
          }}
        >
          {loading
            ? "VERIFYING BLTI CONNECTION"
            : error
              ? "BLTI CONNECTION UNAVAILABLE"
              : "LIVE PLAYER VALUATIONS UNAVAILABLE"}
        </strong>

        <p
          style={{
            fontSize: 13,
            margin: "5px 0",
          }}
        >
          {loading
            ? "Checking the valuation gateway."
            : error ??
              "The BLTI infrastructure is connected. " +
              "Production player valuations are not " +
              "available through this interface yet."}
        </p>

        <p
          style={{
            fontSize: 12,
            margin: "5px 0 0",
          }}
        >
          The trade evaluator below uses
          demonstration data only.
          No official approvals or vetoes
          are issued by BLTI.
        </p>
      </div>

      {status && (
        <>
          <div
            style={{
              ...grid,
              marginTop: 18,
            }}
          >
            <Metric
              label="LEAGUE FORMAT"
              value={`${status.league.teams} TEAM`}
              detail={
                `${status.league.format.toUpperCase()} · ` +
                `${status.league.receptionPoints} PPR · ` +
                `${status.league.passingTouchdownPoints}-PT PASS TD`
              }
            />

            <Metric
              label="TRADE SEPARATION LIMIT"
              value={
                status.league.maximumTradeGap
                  .toFixed(2)
              }
              detail="Existing league threshold; BLTI calibration pending."
            />

            <Metric
              label="PACKAGE ADJUSTMENT"
              value={
                `${Math.round(
                  status.league
                    .surplusPlayerDiscount * 100
                )}%`
              }
              detail="Discount applied to surplus players in uneven packages."
            />

            <Metric
              label="VALUATION AVAILABILITY"
              value="OFFLINE"
              detail="No production player values loaded."
            />
          </div>

          <div
            style={{
              ...grid,
              marginTop: 14,
            }}
          >
            <div style={panel}>
              <h3
                style={{
                  fontFamily: "Georgia,serif",
                  fontSize: 19,
                  marginTop: 0,
                }}
              >
                Valuation Data
              </h3>

              <StatusRow
                label="Gateway connection"
                complete={true}
                positiveLabel="CONNECTED"
              />

              <StatusRow
                label="Player valuations"
                complete={false}
                negativeLabel="UNAVAILABLE"
              />

              <StatusRow
                label="Data freshness"
                complete={false}
                negativeLabel="UNKNOWN"
              />

              <StatusRow
                label="Fallback snapshot"
                complete={false}
                negativeLabel="NOT LOADED"
              />

              <StatusRow
                label="Official rulings"
                complete={false}
                negativeLabel="DISABLED"
              />

              <p
                style={{
                  fontSize: 12,
                  color: colors.muted,
                  marginBottom: 0,
                }}
              >
                No valuation timestamps or
                confidence scores are available.
              </p>
            </div>

            <div style={panel}>
              <h3
                style={{
                  fontFamily: "Georgia,serif",
                  fontSize: 19,
                  marginTop: 0,
                }}
              >
                Data Protection
              </h3>

              <p style={{ fontSize: 13 }}>
                <strong>
                  {status.freshnessPolicy
                    .freshMarketAgeHours} hours
                </strong>
                {" — "}
                maximum fresh market data age.
              </p>

              <p style={{ fontSize: 13 }}>
                <strong>
                  {status.freshnessPolicy
                    .maximumFallbackAgeHours / 24} days
                </strong>
                {" — "}
                maximum fallback snapshot age.
              </p>

              <p style={{ fontSize: 13 }}>
                <strong>
                  {status.freshnessPolicy
                    .maximumStatisticalWeekLag} week
                </strong>
                {" — "}
                maximum statistical fallback lag.
              </p>

              <p style={{ fontSize: 12 }}>
                Missing player values are not
                replaced with zero. Stale data
                cannot generate a trade ruling.
              </p>
            </div>
          </div>

          <section
            style={{
              ...panel,
              marginTop: 14,
            }}
          >
            <h3
              style={{
                fontFamily: "Georgia,serif",
                fontSize: 21,
                marginTop: 0,
              }}
            >
              Player Valuations
            </h3>

            <div
              style={{
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 12,
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: colors.cream,
                    }}
                  >
                    {[
                      "PLAYER",
                      "POSITION",
                      "TEAM",
                      "BLTI VALUE",
                      "CONFIDENCE",
                    ].map(label => (
                      <th
                        key={label}
                        scope="col"
                        style={{
                          padding: 10,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        padding: "24px 12px",
                        textAlign: "center",
                        color: colors.muted,
                      }}
                    >
                      No authorized player
                      valuation dataset is loaded.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p
              style={{
                fontSize: 12,
                color: colors.muted,
                marginBottom: 0,
              }}
            >
              Actual BLTI player values will
              appear here after production
              retrieval is implemented and
              authorized.
            </p>
          </section>

          <div
            style={{
              marginTop: 14,
              borderTop:
                `1px solid ${colors.border}`,
              paddingTop: 14,
            }}
          >
            <button
              type="button"
              aria-expanded={showDetails}
              aria-controls="blti-system-details"
              onClick={() =>
                setShowDetails(value => !value)
              }
              style={{
                ...button,
                background: colors.cream,
                color: colors.ink,
              }}
            >
              {showDetails
                ? "HIDE SYSTEM DETAILS"
                : "VIEW SYSTEM DETAILS"}
            </button>
          </div>

          {showDetails && (
            <div
              id="blti-system-details"
              style={{
                marginTop: 14,
              }}
            >
              <div style={grid}>
                <div style={panel}>
                  <h3
                    style={{
                      fontFamily: "Georgia,serif",
                      fontSize: 19,
                      marginTop: 0,
                    }}
                  >
                    Infrastructure
                    {" · "}
                    {completedInfrastructure}
                    /
                    {infrastructureChecks.length}
                  </h3>

                  {infrastructureChecks.map(
                    check => (
                      <StatusRow
                        key={check.label}
                        label={check.label}
                        complete={check.complete}
                      />
                    )
                  )}
                </div>

                <div style={panel}>
                  <h3
                    style={{
                      fontFamily: "Georgia,serif",
                      fontSize: 19,
                      marginTop: 0,
                    }}
                  >
                    Production Requirements
                    {" · "}
                    {completedProduction}
                    /
                    {productionChecks.length}
                  </h3>

                  {productionChecks.map(
                    check => (
                      <StatusRow
                        key={check.label}
                        label={check.label}
                        complete={check.complete}
                        positiveLabel="VERIFIED"
                      />
                    )
                  )}
                </div>
              </div>

              <div
                style={{
                  ...panel,
                  marginTop: 14,
                }}
              >
                <StatusRow
                  label="Automatic refresh"
                  complete={
                    status.infrastructure
                      .refreshEnabled
                  }
                  positiveLabel="ENABLED"
                  negativeLabel="DISABLED"
                />

                <StatusRow
                  label="Automatic storage"
                  complete={
                    status.infrastructure
                      .automaticStorageEnabled
                  }
                  positiveLabel="ENABLED"
                  negativeLabel="DISABLED"
                />

                <p
                  style={{
                    fontSize: 12,
                    marginBottom: 0,
                  }}
                >
                  Formula version:
                  {" "}
                  {status.formulaVersion}
                  {" · "}
                  Trade policy:
                  {" "}
                  {status.tradePolicyVersion}
                </p>
              </div>

              {status.issues.length > 0 && (
                <div
                  style={{
                    background: "#fff0c9",
                    padding: 14,
                    marginTop: 14,
                    fontSize: 12,
                  }}
                >
                  <strong>
                    Outstanding requirements
                  </strong>

                  <ul
                    style={{
                      paddingLeft: 20,
                      marginBottom: 0,
                    }}
                  >
                    {status.issues.map(
                      (issue, index) => (
                        <li
                          key={`${index}-${issue}`}
                        >
                          {issue}
                        </li>
                      )
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          <p
            style={{
              fontSize: 11,
              color: colors.muted,
              marginBottom: 0,
              marginTop: 16,
            }}
          >
            Status checked:
            {" "}
            {checkedAt ?? "Unavailable"}.
            This is the gateway check time,
            not the player valuation update time.
          </p>
        </>
      )}
    </section>
  );
}