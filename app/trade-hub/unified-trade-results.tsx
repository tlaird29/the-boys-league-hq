
"use client";

import type {
  evaluateBltiUnifiedTrade,
} from "../../lib/blti-unified-trade-engine";

import type {
  BltiTradeSuggestion,
} from "../../lib/blti-unified-trade-suggestions";

import type {
  Trade,
} from "../../lib/trade-engine";

import {
  paper,
  columns,
  action,
  heading,
  muted,
  formatBlti,
  signedBlti,
} from "./unified-styles";

export type UnifiedTradeAssessment =
  NonNullable<
    ReturnType<
      typeof evaluateBltiUnifiedTrade
    >["assessment"]
  >;

type Props = {
  assessment: UnifiedTradeAssessment;
  suggestions: BltiTradeSuggestion[];
  teamA: string;
  teamB: string;
  disabled: boolean;
  onApply: (trade: Trade) => void;
};

export default function UnifiedTradeResults({
  assessment,
  suggestions,
  teamA,
  teamB,
  disabled,
  onApply,
}: Props) {
  const color =
    assessment.withinThreshold
      ? "#21613b"
      : "#a52b2b";

  return (
    <>
      <section style={paper}>
        <h2 style={heading}>
          TRADE EVALUATION
        </h2>

        <div
          style={{
            textAlign: "center",
            padding: 24,
            border: `2px solid ${color}`,
            marginBottom: 18,
          }}
        >
          <div style={muted}>
            BLTI TRADE SEPARATION
          </div>

          <div
            style={{
              fontSize: 56,
              fontFamily: "Georgia, serif",
              fontWeight: 800,
              color,
            }}
          >
            {formatBlti(assessment.gap)}
          </div>

          <strong style={{ color }}>
            {assessment.withinThreshold
              ? "WITHIN 25-POINT LIMIT"
              : "EXCEEDS 25-POINT LIMIT"}
          </strong>

          <p>
            {assessment.classification}
          </p>

          <p style={muted}>
            Numerical assessment only.
            Not an official commissioner ruling.
          </p>
        </div>

        <div style={columns}>
          <div style={paper}>
            <h3>{teamA}</h3>

            <p>
              Players sent:{" "}
              <strong>
                {formatBlti(assessment.rawA)}
              </strong>
            </p>

            <p>
              Package replacement adjustment:{" "}
              <strong>
                {signedBlti(
                  assessment.replacementAdjustmentA
                )}
              </strong>
            </p>

            <p>
              Adjusted package value:{" "}
              <strong>
                {formatBlti(
                  assessment.adjustedA
                )}
              </strong>
            </p>

            <p>
              Projected lineup change:{" "}
              <strong>
                {signedBlti(
                  assessment.lineupA
                )}
              </strong>
            </p>
          </div>

          <div style={paper}>
            <h3>{teamB}</h3>

            <p>
              Players sent:{" "}
              <strong>
                {formatBlti(assessment.rawB)}
              </strong>
            </p>

            <p>
              Package replacement adjustment:{" "}
              <strong>
                {signedBlti(
                  assessment.replacementAdjustmentB
                )}
              </strong>
            </p>

            <p>
              Adjusted package value:{" "}
              <strong>
                {formatBlti(
                  assessment.adjustedB
                )}
              </strong>
            </p>

            <p>
              Projected lineup change:{" "}
              <strong>
                {signedBlti(
                  assessment.lineupB
                )}
              </strong>
            </p>
          </div>
        </div>

        <h3>Good Faith Recommendation</h3>

        <p>{assessment.goodFaith}</p>

        {assessment.provisional && (
          <p style={muted}>
            This assessment includes
            provisional player valuations.
          </p>
        )}

        {assessment.warnings.length > 0 && (
          <>
            <h3>Roster Considerations</h3>

            <ul>
              {assessment.warnings.map(
                (warning, index) => (
                  <li key={index}>
                    {warning}
                  </li>
                )
              )}
            </ul>
          </>
        )}
      </section>

      <section style={paper}>
        <h2 style={heading}>
          WHAT WOULD MAKE THIS TRADE WORK?
        </h2>

        {suggestions.length === 0 && (
          <p style={muted}>
            No better qualifying single-change
            alternative was identified.
          </p>
        )}

        {suggestions.map(
          (suggestion, index) => (
            <div
              key={index}
              style={{
                borderTop:
                  "1px solid #c9bea9",
                padding: "16px 0",
              }}
            >
              <strong>
                {suggestion.description}
              </strong>

              <p>
                New separation:{" "}
                <strong>
                  {formatBlti(suggestion.gap)}
                </strong>
                {" · "}
                Improvement:{" "}
                {formatBlti(
                  suggestion.improvement
                )}
              </p>

              <p style={muted}>
                {teamA} lineup:{" "}
                {signedBlti(
                  suggestion.lineupA
                )}
                {" · "}
                {teamB} lineup:{" "}
                {signedBlti(
                  suggestion.lineupB
                )}
              </p>

              {suggestion.warnings.map(
                (warning, warningIndex) => (
                  <p
                    key={warningIndex}
                    style={muted}
                  >
                    {warning}
                  </p>
                )
              )}

              <button
                type="button"
                style={action}
                disabled={disabled}
                onClick={() =>
                  onApply(suggestion.trade)
                }
              >
                USE THIS ALTERNATIVE
              </button>
            </div>
          )
        )}
      </section>
    </>
  );
}
