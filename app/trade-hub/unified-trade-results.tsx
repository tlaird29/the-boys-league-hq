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

  const favoredTeam =
    assessment.signedGap > 0
      ? teamB
      : assessment.signedGap < 0
        ? teamA
        : null;

  function describe(text: string) {
    return text.replace(
      /Team A|Team B/g,
      match =>
        match === "Team A" ? teamA : teamB
    );
  }

  const sides = [
    {
      name: teamA,
      raw: assessment.rawA,
      adjustment:
        assessment.replacementAdjustmentA,
      adjusted: assessment.adjustedA,
      lineup: assessment.lineupA,
    },
    {
      name: teamB,
      raw: assessment.rawB,
      adjustment:
        assessment.replacementAdjustmentB,
      adjusted: assessment.adjustedB,
      lineup: assessment.lineupB,
    },
  ];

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

          <p>
            {favoredTeam
              ? `Numerical advantage: ${favoredTeam}`
              : "Equal adjusted package values"}
          </p>

          <p style={muted}>
            Numerical assessment only.
            Not an official commissioner ruling.
          </p>
        </div>

        <div style={columns}>
          {sides.map(side => (
            <div
              key={side.name}
              style={paper}
            >
              <h3>{side.name}</h3>

              <p>
                Players sent:{" "}
                <strong>
                  {formatBlti(side.raw)}
                </strong>
              </p>

              <p>
                Package adjustment:{" "}
                <strong>
                  {signedBlti(side.adjustment)}
                </strong>
              </p>

              <p>
                Adjusted package value:{" "}
                <strong>
                  {formatBlti(side.adjusted)}
                </strong>
              </p>

              <p>
                Projected lineup change:{" "}
                <strong>
                  {side.lineup === null
                    ? "Unavailable"
                    : signedBlti(side.lineup)}
                </strong>
              </p>
            </div>
          ))}
        </div>

        <p style={muted}>
          Uneven packages discount surplus
          player value by 20%. No waiver-wire
          additions are included. Roster
          analysis does not override the
          numerical trade limit.
        </p>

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
                    {describe(warning)}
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
            {assessment.withinThreshold
              ? "The current package is within the numerical limit. No better qualifying alternative was identified."
              : "No qualifying single-change alternative was identified without introducing additional roster risks."}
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
                {describe(
                  suggestion.description
                )}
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
                    {describe(warning)}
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
