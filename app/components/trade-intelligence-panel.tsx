
"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  analyzeTradeIntelligence,
  type TeamContext,
} from "../../lib/trade-roster-intelligence";

import type {
  Player,
  Trade,
} from "../../lib/trade-engine";

type Props = {
  players: readonly Player[];
  rosterA: readonly string[];
  rosterB: readonly string[];
  trade: Trade;
};

type ContextInput = {
  enabled: boolean;
  wins: number;
  losses: number;
  ties: number;
  eliminated: boolean;
};

const initialContext: ContextInput = {
  enabled: false,
  wins: 0,
  losses: 0,
  ties: 0,
  eliminated: false,
};

function toContext(
  input: ContextInput
): TeamContext | undefined {
  if (!input.enabled) {
    return undefined;
  }

  return {
    wins: input.wins,
    losses: input.losses,
    ties: input.ties,
    playoffEliminated:
      input.eliminated,
  };
}

function signed(value: number) {
  return (
    (value > 0 ? "+" : "") +
    value.toFixed(2)
  );
}

type TeamAnalysis =
  ReturnType<
    typeof analyzeTradeIntelligence
  >["teamA"];

function TeamReport({
  name,
  report,
}: {
  name: string;
  report: TeamAnalysis;
}) {
  return (
    <article
      style={{
        border: "1px solid #c9bea9",
        padding: 16,
        background: "#faf5e9",
      }}
    >
      <h3
        style={{
          fontFamily: "Georgia,serif",
          fontSize: 23,
          marginBottom: 12,
        }}
      >
        {name}
      </h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "1fr 1fr",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <small>
            Weekly lineup change
          </small>

          <div
            style={{
              fontSize: 27,
              fontWeight: 900,
              color:
                report.lineupChange < 0
                  ? "#b02d2d"
                  : "#197a40",
            }}
          >
            {signed(
              report.lineupChange
            )}
          </div>
        </div>

        <div>
          <small>
            Adjusted value change
          </small>

          <div
            style={{
              fontSize: 27,
              fontWeight: 900,
              color:
                report.valueChange < 0
                  ? "#b02d2d"
                  : "#197a40",
            }}
          >
            {signed(
              report.valueChange
            )}
          </div>
        </div>
      </div>

      <h4>POSITIONAL DEPTH</h4>

      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 13,
          margin: "12px 0 18px",
        }}
      >
        <thead>
          <tr>
            <th align="left">
              Position
            </th>
            <th>Before</th>
            <th>After</th>
            <th>Target</th>
          </tr>
        </thead>

        <tbody>
          {report.positionalDepth.map(
            position => (
              <tr
                key={position.position}
                style={{
                  borderTop:
                    "1px solid #ded5c5",
                }}
              >
                <td
                  style={{
                    padding: "8px 0",
                  }}
                >
                  <strong>
                    {position.position}
                  </strong>
                </td>

                <td align="center">
                  {position.before}
                </td>

                <td
                  align="center"
                  style={{
                    color:
                      position.afterDeficit >
                      position.beforeDeficit
                        ? "#b02d2d"
                        : position.afterDeficit <
                          position.beforeDeficit
                          ? "#197a40"
                          : "inherit",

                    fontWeight: 800,
                  }}
                >
                  {position.after}
                </td>

                <td align="center">
                  {position.target}
                </td>
              </tr>
            )
          )}
        </tbody>
      </table>

      <h4
        style={{
          color: "#197a40",
          marginBottom: 7,
        }}
      >
        BENEFITS
      </h4>

      {report.benefits.length
        ? report.benefits.map(
            benefit => (
              <p
                key={benefit}
                style={{
                  fontSize: 13,
                  marginBottom: 7,
                  lineHeight: 1.5,
                }}
              >
                + {benefit}
              </p>
            )
          )
        : (
          <p style={{ fontSize: 13 }}>
            No modeled benefits identified.
          </p>
        )}

      <h4
        style={{
          color: "#b02d2d",
          marginTop: 16,
          marginBottom: 7,
        }}
      >
        CONCERNS
      </h4>

      {report.concerns.length
        ? report.concerns.map(
            concern => (
              <p
                key={concern}
                style={{
                  fontSize: 13,
                  marginBottom: 7,
                  lineHeight: 1.5,
                }}
              >
                • {concern}
              </p>
            )
          )
        : (
          <p style={{ fontSize: 13 }}>
            No modeled concerns identified.
          </p>
        )}

      <p
        style={{
          marginTop: 14,
          fontSize: 12,
          color: "#6c675e",
        }}
      >
        {report.teamContextAvailable
          ? report.winPercentage === null
            ? "Sample team record has no completed games."
            : `Sample winning percentage: ${(report.winPercentage * 100).toFixed(1)}%`
          : "Standings context unavailable."}
      </p>

      {report.heightenedReview && (
        <div
          style={{
            background: "#fff0c9",
            border: "1px solid #b39550",
            padding: 10,
            marginTop: 12,
            fontWeight: 800,
            fontSize: 13,
          }}
        >
          HEIGHTENED REVIEW REQUIRED
        </div>
      )}
    </article>
  );
}

function ContextEditor({
  name,
  value,
  onChange,
}: {
  name: string;
  value: ContextInput;
  onChange: (value: ContextInput) => void;
}) {
  return (
    <div
      style={{
        border: "1px solid #c9bea9",
        padding: 12,
      }}
    >
      <strong>{name}</strong>

      <label
        style={{
          display: "block",
          fontSize: 13,
          margin: "10px 0",
        }}
      >
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={event =>
            onChange({
              ...value,
              enabled:
                event.target.checked,
            })
          }
        />

        {" Use fictional standings context"}
      </label>

      {value.enabled && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(3,1fr)",
              gap: 8,
            }}
          >
            {(
              [
                "wins",
                "losses",
                "ties",
              ] as const
            ).map(field => (
              <label
                key={field}
                style={{
                  fontSize: 12,
                }}
              >
                {field.toUpperCase()}

                <input
                  type="number"
                  min={0}
                  max={20}
                  step={1}
                  value={value[field]}
                  style={{
                    width: "100%",
                    padding: 7,
                    border:
                      "1px solid #c9bea9",
                    color: "#253027",
                    background: "#fff",
                  }}
                  onChange={event => {
                    const number =
                      Number(
                        event.target.value
                      );

                    onChange({
                      ...value,

                      [field]:
                        Number.isFinite(number)
                          ? Math.max(
                              0,
                              Math.min(
                                20,
                                Math.floor(number)
                              )
                            )
                          : 0,
                    });
                  }}
                />
              </label>
            ))}
          </div>

          <label
            style={{
              display: "block",
              fontSize: 13,
              marginTop: 12,
            }}
          >
            <input
              type="checkbox"
              checked={value.eliminated}
              onChange={event =>
                onChange({
                  ...value,
                  eliminated:
                    event.target.checked,
                })
              }
            />

            {" Eliminated from playoff contention"}
          </label>
        </>
      )}
    </div>
  );
}

export default function TradeIntelligencePanel({
  players,
  rosterA,
  rosterB,
  trade,
}: Props) {
  const [contextA, setContextA] =
    useState<ContextInput>({
      ...initialContext,
    });

  const [contextB, setContextB] =
    useState<ContextInput>({
      ...initialContext,
    });

  const [showContext, setShowContext] =
    useState(false);

  const analysis = useMemo(
    () =>
      analyzeTradeIntelligence(
        players,
        rosterA,
        rosterB,
        trade,
        toContext(contextA),
        toContext(contextB)
      ),
    [
      players,
      rosterA,
      rosterB,
      trade,
      contextA,
      contextB,
    ]
  );

  const recommendationColor =
    analysis.recommendation ===
      "REBALANCE"
      ? "#b02d2d"
      : analysis.heightenedReview
        ? "#986522"
        : analysis.mutualLineupBenefit
          ? "#197a40"
          : "#253027";

  return (
    <section
      style={{
        background: "#fffdf6",
        border: "1px solid #c9bea9",
        borderTop:
          "4px double #253027",
        padding: 18,
        marginTop: 18,
        color: "#253027",
      }}
    >
      <p
        style={{
          fontSize: 11,
          letterSpacing: 2,
          fontWeight: 800,
        }}
      >
        THE BOYS · TRADE INTELLIGENCE
      </p>

      <h2
        style={{
          fontFamily: "Georgia,serif",
          fontSize: 30,
          margin: "8px 0",
        }}
      >
        THE COMMISSIONER&apos;S DESK
      </h2>

      <p
        style={{
          fontSize: 13,
          lineHeight: 1.6,
        }}
      >
        Every trade has two sides.
        Evaluate the benefits, roster
        weaknesses and competitive
        impact for both managers.
      </p>

      <div
        style={{
          background: "#f4eee3",
          border:
            `2px solid ${recommendationColor}`,
          padding: 16,
          margin: "18px 0",
          textAlign: "center",
        }}
      >
        <small>
          GOOD FAITH RECOMMENDATION
        </small>

        <h3
          style={{
            fontSize: 25,
            color: recommendationColor,
            margin: "8px 0",
          }}
        >
          {analysis.recommendation}
        </h3>

        <p>
          Numerical result:
          {" "}
          <strong>
            {analysis.numericalDecision}
          </strong>
          {" · "}
          {analysis.assessment.gap.toFixed(2)}
          {" / 25.00 points"}
        </p>

        <p
          style={{
            fontSize: 12,
            marginTop: 8,
          }}
        >
          Advisory review only.
          The numerical rule is unchanged.
        </p>
      </div>

      <button
        type="button"
        onClick={() =>
          setShowContext(value => !value)
        }
        style={{
          background: "#243026",
          color: "#fffdf6",
          padding: "10px 14px",
          border: 0,
          cursor: "pointer",
          fontWeight: 800,
          marginBottom: 12,
        }}
      >
        {showContext
          ? "HIDE SAMPLE STANDINGS"
          : "TEST SAMPLE STANDINGS"}
      </button>

      {showContext && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit,minmax(min(100%,260px),1fr))",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <ContextEditor
            name="Team A"
            value={contextA}
            onChange={setContextA}
          />

          <ContextEditor
            name="Team B"
            value={contextB}
            onChange={setContextB}
          />
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit,minmax(min(100%,260px),1fr))",
          gap: 16,
        }}
      >
        <TeamReport
          name="TEAM A ANALYSIS"
          report={analysis.teamA}
        />

        <TeamReport
          name="TEAM B ANALYSIS"
          report={analysis.teamB}
        />
      </div>

      {analysis.warnings.length > 0 && (
        <div
          style={{
            background: "#fff0c9",
            padding: 14,
            marginTop: 18,
            border: "1px solid #b39550",
          }}
        >
          <strong>
            COMMISSIONER REVIEW FLAGS
          </strong>

          {analysis.warnings.map(
            warning => (
              <p
                key={warning}
                style={{
                  fontSize: 13,
                  lineHeight: 1.6,
                  marginTop: 7,
                }}
              >
                • {warning}
              </p>
            )
          )}
        </div>
      )}

      <p
        style={{
          marginTop: 18,
          fontSize: 12,
          color: "#6c675e",
          lineHeight: 1.6,
        }}
      >
        Demonstration analysis only.
        Depth targets, player values and
        standings inputs are illustrative.
        Risk flags do not establish
        collusion or manager intent.
        Official rulings remain disabled.
      </p>
    </section>
  );
}
