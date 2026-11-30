
"use client";

import Link from "next/link";
import TradeIntelligencePanel from "../components/trade-intelligence-panel";

import {
  useMemo,
  useState,
} from "react";

import type {
  CSSProperties,
} from "react";

import {
  createTradeEngine,
  TRADE_RULES,
  type Trade,
  type Assessment,
} from "../../lib/trade-engine";

import {
  DEMO_PLAYERS,
  DEMO_ROSTER_A,
  DEMO_ROSTER_B,
  DEMO_TRADE,
  TRADE_DATA_STATUS,
} from "../../lib/trade-demo-data";

type Side = "A" | "B";

type Suggestion = {
  trade: Trade;
  assessment: Assessment;
  changes: number;
  quality: number;
  reason: string;
};

type Saved = {
  date: string;
  label: string;
  assessment: Assessment;
};

const engine =
  createTradeEngine(DEMO_PLAYERS);

const index =
  new Map(
    DEMO_PLAYERS.map(
      p => [p.id, p]
    )
  );

const paper: CSSProperties = {
  background: "#fffdf6",
  border: "1px solid #c9bea9",
  padding: 18,
};

const action: CSSProperties = {
  background: "#243026",
  color: "#fffdf6",
  border: 0,
  padding: "11px 15px",
  fontWeight: 800,
  cursor: "pointer",
};

const input: CSSProperties = {
  background: "#fff",
  border: "1px solid #aaa08e",
  padding: 10,
  width: "100%",
  color: "#243026",
};

const columns: CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit,minmax(min(100%,270px),1fr))",
  gap: 18,
};

const fmt = (n: number) =>
  n.toFixed(2);

const signed = (n: number) =>
  `${n > 0 ? "+" : ""}${fmt(n)}`;

const unique = (ids: string[]) =>
  [...new Set(ids)];

function names(ids: string[]) {
  return ids.map(
    id => index.get(id)?.name ?? id
  ).join(", ") || "Nobody";
}

function tradeKey(trade: Trade) {
  return (
    [...trade.a].sort().join("|") +
    "::" +
    [...trade.b].sort().join("|")
  );
}

function recommendationEngine(
  rosterA: string[],
  rosterB: string[],
  original: Trade
): Suggestion[] {
  if (
    !engine.validTrade(
      rosterA,
      rosterB,
      original
    )
  ) {
    return [];
  }

  const seen =
    new Set<string>([
      tradeKey(original),
    ]);

  const proposals: Trade[] = [];

  function add(
    a: string[],
    b: string[]
  ) {
    const trade = {
      a: unique(a),
      b: unique(b),
    };

    if (
      !engine.validTrade(
        rosterA,
        rosterB,
        trade
      )
    ) {
      return;
    }

    const key =
      tradeKey(trade);

    if (seen.has(key)) return;

    seen.add(key);
    proposals.push(trade);
  }

  for (
    const side of ["A", "B"] as const
  ) {
    const current =
      side === "A"
        ? original.a
        : original.b;

    const roster =
      side === "A"
        ? rosterA
        : rosterB;

    function withSide(ids: string[]) {
      if (side === "A") {
        add(ids, original.b);
      } else {
        add(original.a, ids);
      }
    }

    for (
      const id of roster.filter(
        id => !current.includes(id)
      )
    ) {
      withSide([...current, id]);

      for (const existing of current) {
        withSide([
          ...current.filter(
            x => x !== existing
          ),
          id,
        ]);
      }
    }

    for (const existing of current) {
      withSide(
        current.filter(
          id => id !== existing
        )
      );
    }
  }

  for (
    const a of rosterA.slice(0, 16)
  ) {
    for (
      const b of rosterB.slice(0, 16)
    ) {
      add([a], [b]);
    }
  }

  const scored =
    proposals.map(trade => {
      const assessment =
        engine.evaluate(
          rosterA,
          rosterB,
          trade
        );

      const originalIds = [
        ...original.a,
        ...original.b,
      ];

      const newIds = [
        ...trade.a,
        ...trade.b,
      ];

      const changes =
        originalIds.filter(
          id => !newIds.includes(id)
        ).length +
        newIds.filter(
          id => !originalIds.includes(id)
        ).length;

      const lineupBenefit =
        Math.max(
          -10,
          Math.min(
            10,
            assessment.lineupA
          )
        ) +
        Math.max(
          -10,
          Math.min(
            10,
            assessment.lineupB
          )
        );

      const quality =
        (assessment.allowed ? 100 : -100) -
        changes * 11 -
        assessment.gap * 0.30 +
        lineupBenefit * 0.8 -
        assessment.riskFlags.length * 12;

      const reason =
        assessment.riskFlags.length > 0
          ? "Meets the numerical rule, but " +
            "requires additional roster review."
          : assessment.lineupA > 0 &&
            assessment.lineupB > 0
            ? "Both teams improve their " +
              "modeled starting lineups."
            : "A possible negotiation alternative " +
              "that meets the numerical rule.";

      return {
        trade,
        assessment,
        changes,
        quality,
        reason,
      };
    })
    .filter(
      s => s.assessment.allowed
    )
    .sort(
      (a, b) =>
        b.quality - a.quality ||
        a.assessment.gap -
          b.assessment.gap
    );

  const result: Suggestion[] = [];

  for (const suggestion of scored) {
    const a =
      [...suggestion.trade.a]
        .sort().join("|");

    const b =
      [...suggestion.trade.b]
        .sort().join("|");

    if (
      result.some(
        existing =>
          [...existing.trade.a]
            .sort().join("|") === a ||
          [...existing.trade.b]
            .sort().join("|") === b
      )
    ) {
      continue;
    }

    result.push(suggestion);

    if (result.length === 3) {
      break;
    }
  }

  return result;
}

export default function TradeHubPage() {
  const [rosterA, setRosterA] =
    useState<string[]>([
      ...DEMO_ROSTER_A,
    ]);

  const [rosterB, setRosterB] =
    useState<string[]>([
      ...DEMO_ROSTER_B,
    ]);

  const [trade, setTrade] =
    useState<Trade>({
      a: [...DEMO_TRADE.a],
      b: [...DEMO_TRADE.b],
    });

  const [evaluated, setEvaluated] =
    useState(false);

  const [history, setHistory] =
    useState<Saved[]>([]);

  const [showRoster, setShowRoster] =
    useState(false);

  const [
    showRecommendations,
    setShowRecommendations,
  ] = useState(false);

  const valid =
    engine.validTrade(
      rosterA,
      rosterB,
      trade
    );

  const result =
    useMemo(
      () =>
        valid
          ? engine.evaluate(
              rosterA,
              rosterB,
              trade
            )
          : null,
      [rosterA, rosterB, trade, valid]
    );

  const suggestions =
    useMemo(
      () =>
        valid && showRecommendations
          ? recommendationEngine(
              rosterA,
              rosterB,
              trade
            )
          : [],
      [
        rosterA,
        rosterB,
        trade,
        valid,
        showRecommendations,
      ]
    );

  function resetEvaluation() {
    setEvaluated(false);
    setShowRecommendations(false);
  }

  function changeTrade(
    side: Side,
    id: string,
    add: boolean
  ) {
    if (!id) return;

    const key =
      side === "A" ? "a" : "b";

    setTrade(current => {
      const selected =
        current[key];

      if (
        add &&
        selected.length >=
          TRADE_RULES.maximumPlayersPerSide
      ) {
        return current;
      }

      return {
        ...current,

        [key]: add
          ? unique([...selected, id])
          : selected.filter(
              x => x !== id
            ),
      };
    });

    resetEvaluation();
  }

  function changeRoster(
    side: Side,
    id: string,
    add: boolean
  ) {
    if (!id) return;

    const setter =
      side === "A"
        ? setRosterA
        : setRosterB;

    const other =
      side === "A"
        ? rosterB
        : rosterA;

    if (
      add && other.includes(id)
    ) {
      return;
    }

    setter(roster =>
      add
        ? unique([...roster, id])
        : roster.filter(
            x => x !== id
          )
    );

    if (!add) {
      setTrade(current => ({
        a:
          side === "A"
            ? current.a.filter(
                x => x !== id
              )
            : current.a,

        b:
          side === "B"
            ? current.b.filter(
                x => x !== id
              )
            : current.b,
      }));
    }

    resetEvaluation();
  }

  function renderTradeSide(
    side: Side,
    roster: string[],
    selected: string[]
  ) {
    return (
      <section style={paper}>
        <h2
          style={{
            fontFamily: "Georgia,serif",
            fontSize: 24,
            marginBottom: 12,
          }}
        >
          TEAM {side} SENDS
        </h2>

        {selected.map(id => (
          <div
            key={id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 8,
              padding: "9px 0",
              borderBottom: "1px solid #ded5c5",
            }}
          >
            <span>
              <strong>
                {index.get(id)?.name}
              </strong>

              <div
                style={{
                  fontSize: 12,
                  opacity: 0.7,
                }}
              >
                {index.get(id)?.pos}
                {" · "}
                {fmt(
                  index.get(id)?.value ?? 0
                )}
                {" value"}
              </div>
            </span>

            <button
              type="button"
              aria-label={
                `Remove ${index.get(id)?.name}`
              }
              onClick={() =>
                changeTrade(
                  side,
                  id,
                  false
                )
              }
              style={{
                cursor: "pointer",
                background: "transparent",
                border: "1px solid #c9bea9",
                padding: "2px 10px",
                color: "#253027",
              }}
            >
              ×
            </button>
          </div>
        ))}

        <select
          aria-label={
            `Add player from Team ${side}`
          }
          value=""
          disabled={
            selected.length >=
              TRADE_RULES.maximumPlayersPerSide
          }
          style={{
            ...input,
            marginTop: 14,
          }}
          onChange={e =>
            changeTrade(
              side,
              e.target.value,
              true
            )
          }
        >
          <option value="">
            Add player from Team {side}...
          </option>

          {roster
            .filter(
              id => !selected.includes(id)
            )
            .map(id => (
              <option
                key={id}
                value={id}
              >
                {index.get(id)?.name}
                {" · "}
                {index.get(id)?.pos}
                {" · "}
                {fmt(
                  index.get(id)?.value ?? 0
                )}
              </option>
            ))}
        </select>

        <p style={{ marginTop: 12 }}>
          <strong>
            Raw value: {fmt(
              engine.sum(selected)
            )}
          </strong>
        </p>
      </section>
    );
  }

  function renderRoster(
    side: Side,
    roster: string[]
  ) {
    const other =
      side === "A"
        ? rosterB
        : rosterA;

    const lineup =
      engine.lineup(roster);

    return (
      <section style={paper}>
        <h3
          style={{
            fontFamily: "Georgia,serif",
            fontSize: 21,
          }}
        >
          Team {side} roster ({roster.length})
        </h3>

        <p style={{ fontSize: 13 }}>
          Modeled starters:
          {" "}{fmt(lineup.points)} pts/week
        </p>

        <p
          style={{
            fontSize: 12,
            marginBottom: 12,
            color:
              lineup.missing.length
                ? "#b02d2d"
                : "#197a40",
          }}
        >
          {lineup.missing.length
            ? `Unfilled slots: ${lineup.missing.join(", ")}`
            : "All modeled starter slots filled."}
        </p>

        <div
          style={{
            maxHeight: 220,
            overflowY: "auto",
          }}
        >
          {roster.map(id => (
            <div
              key={id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "5px 0",
                gap: 8,
              }}
            >
              <span>
                {index.get(id)?.name}
                {" "}
                <small>
                  ({index.get(id)?.pos})
                </small>
              </span>

              <button
                type="button"
                onClick={() =>
                  changeRoster(
                    side,
                    id,
                    false
                  )
                }
                style={{
                  cursor: "pointer",
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <select
          aria-label={
            `Add to Team ${side} roster`
          }
          value=""
          style={{
            ...input,
            marginTop: 12,
          }}
          onChange={e =>
            changeRoster(
              side,
              e.target.value,
              true
            )
          }
        >
          <option value="">
            Add sample player...
          </option>

          {DEMO_PLAYERS
            .filter(
              p =>
                !roster.includes(p.id) &&
                !other.includes(p.id)
            )
            .map(p => (
              <option
                key={p.id}
                value={p.id}
              >
                {p.name} · {p.pos}
              </option>
            ))}
        </select>
      </section>
    );
  }

  function loadSuggestion(
    suggestion: Suggestion
  ) {
    setTrade({
      a: [...suggestion.trade.a],
      b: [...suggestion.trade.b],
    });

    setEvaluated(true);
    setShowRecommendations(false);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  const statusColor =
    result?.allowed
      ? "#197a40"
      : "#b02d2d";

  const rosterImpact =
    result
      ? engine.applyTrade(
          rosterA,
          rosterB,
          trade
        )
      : null;

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "24px 18px 80px",
        color: "#253027",
      }}
    >
      <header
        style={{
          textAlign: "center",
          borderBottom: "5px double #253027",
          paddingBottom: 20,
        }}
      >
        <Link
          href="/"
          style={{
            fontSize: 13,
            textDecoration: "underline",
          }}
        >
          ← BACK TO THE BOYS
        </Link>

        <p
          style={{
            fontSize: 12,
            letterSpacing: 3,
            marginTop: 18,
          }}
        >
          THE BOYS LEAGUE HQ ·
          COMMISSIONER&apos;S EDITION
        </p>

        <h1
          style={{
            fontFamily: "Georgia,serif",
            fontSize: "clamp(38px,7vw,72px)",
            margin: "10px 0",
          }}
        >
          THE TRADE HUB
        </h1>

        <p
          style={{
            fontFamily: "Georgia,serif",
            fontStyle: "italic",
          }}
        >
          Fair trades. Better negotiations.
          No charity cases.
        </p>
      </header>

      <div
        style={{
          background: "#fff0c9",
          border: "1px solid #b39550",
          padding: 16,
          margin: "22px 0",
          lineHeight: 1.55,
        }}
      >
        <strong>
          DEMO MODE — NOT FOR OFFICIAL
          LEAGUE RULINGS
        </strong>

        <p>
          {TRADE_DATA_STATUS.message}
        </p>

        <p>
          Six-point passing TD calibration
          and actual league roster settings
          remain unverified.
        </p>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
          fontSize: 13,
          fontWeight: 800,
          marginBottom: 20,
        }}
      >
        <span>
          10 TEAM · REDRAFT · FULL PPR
        </span>

        <span>
          TARGET: 6-POINT PASSING TD
        </span>

        <span>
          LIMIT: 25.00 POINTS
        </span>
      </div>

      <section
        style={{
          ...paper,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2
              style={{
                fontFamily: "Georgia,serif",
                fontSize: 22,
              }}
            >
              Team Rosters
            </h2>

            <p style={{ fontSize: 13 }}>
              Edit the sample rosters to test
              roster-aware trade evaluations.
            </p>
          </div>

          <button
            type="button"
            style={action}
            onClick={() =>
              setShowRoster(v => !v)
            }
          >
            {showRoster
              ? "HIDE ROSTERS"
              : "EDIT ROSTERS"}
          </button>
        </div>

        {showRoster && (
          <div
            style={{
              ...columns,
              marginTop: 14,
            }}
          >
            {renderRoster("A", rosterA)}
            {renderRoster("B", rosterB)}
          </div>
        )}
      </section>

      <div style={columns}>
        {renderTradeSide(
          "A",
          rosterA,
          trade.a
        )}

        {renderTradeSide(
          "B",
          rosterB,
          trade.b
        )}
      </div>

      {!valid && (
        <p
          style={{
            color: "#b02d2d",
            marginTop: 12,
          }}
        >
          Choose one to three players
          from each team&apos;s own roster.
        </p>
      )}

      <div
        style={{
          display: "flex",
          gap: 10,
          justifyContent: "center",
          flexWrap: "wrap",
          margin: "22px 0",
        }}
      >
        <button
          type="button"
          disabled={!valid}
          style={{
            ...action,
            opacity: valid ? 1 : 0.5,
          }}
          onClick={() => {
            setEvaluated(true);
            setShowRecommendations(false);
          }}
        >
          EVALUATE TRADE
        </button>

        <button
          type="button"
          style={{
            ...action,
            background: "#e8e0d1",
            color: "#253027",
          }}
          onClick={() => {
            setTrade({
              a: [],
              b: [],
            });

            resetEvaluation();
          }}
        >
          CLEAR TRADE
        </button>
      </div>

      {evaluated && result && (
        <>
          <section
            style={{
              ...paper,
              border:
                `2px solid ${statusColor}`,
              textAlign: "center",
              padding: 24,
            }}
          >
            <p
              style={{
                fontWeight: 900,
                color: statusColor,
              }}
            >
              PROVISIONAL
              {" "}
              {result.allowed
                ? "ALLOWED"
                : "VETOED"}
            </p>

            <p
              style={{
                fontSize: 12,
                letterSpacing: 2,
                marginTop: 12,
              }}
            >
              FINAL ADJUSTED SEPARATION
            </p>

            <div
              style={{
                fontSize:
                  "clamp(52px,9vw,88px)",
                fontWeight: 900,
                color: statusColor,
              }}
            >
              {fmt(result.gap)}
            </div>

            <p>
              25.00-point league threshold
            </p>

            <div
              style={{
                ...columns,
                textAlign: "left",
                marginTop: 20,
              }}
            >
              {[
                {
                  name: "TEAM A",
                  raw: result.rawA,
                  discount: result.packageA,
                  adjusted: result.adjustedA,
                  lineup: result.lineupA,
                },
                {
                  name: "TEAM B",
                  raw: result.rawB,
                  discount: result.packageB,
                  adjusted: result.adjustedB,
                  lineup: result.lineupB,
                },
              ].map(side => (
                <div
                  key={side.name}
                  style={{
                    background: "#f4eee3",
                    padding: 14,
                    lineHeight: 1.8,
                  }}
                >
                  <strong>{side.name}</strong>

                  <p>
                    Outgoing raw value:
                    {" "}{fmt(side.raw)}
                  </p>

                  <p>
                    Package discount:
                    {" −"}{fmt(side.discount)}
                  </p>

                  <p>
                    Adjusted value:
                    {" "}{fmt(side.adjusted)}
                  </p>

                  <p>
                    Modeled lineup change:
                    {" "}
                    <strong>
                      {signed(side.lineup)}
                      {" pts/week"}
                    </strong>
                  </p>
                </div>
              ))}
            </div>

            <div
              style={{
                background: "#f4eee3",
                padding: 14,
                marginTop: 16,
                fontSize: 13,
                lineHeight: 1.8,
              }}
            >
              <p>
                Raw separation:
                {" "}
                {fmt(
                  Math.abs(
                    result.rawA -
                    result.rawB
                  )
                )}
              </p>

              <p>
                Package-adjusted separation:
                {" "}
                {fmt(
                  Math.abs(
                    result.adjustedA -
                    result.adjustedB
                  )
                )}
              </p>

              <p>
                Signed lineup correction:
                {" "}
                {signed(
                  result.lineupCorrection
                )}
              </p>

              <p>
                {result.signedGap > 0
                  ? "Final model favors Team B."
                  : result.signedGap < 0
                    ? "Final model favors Team A."
                    : "Final model is balanced."}
              </p>
            </div>

            <button
              type="button"
              style={{
                ...action,
                marginTop: 15,
              }}
              onClick={() =>
                setHistory(current => [
                  {
                    date:
                      new Date()
                        .toLocaleString(),

                    label:
                      `${names(trade.a)} for ${names(trade.b)}`,

                    assessment: {
                      ...result,
                    },
                  },
                  ...current,
                ])
              }
            >
              SAVE SESSION EVALUATION
            </button>
          </section>

          <section
            style={{
              ...paper,
              marginTop: 18,
            }}
          >
            <h2
              style={{
                fontFamily: "Georgia,serif",
                fontSize: 27,
              }}
            >
              TRADE EVALUATION
            </h2>

            {[
              {
                name: "Team A",
                change: result.lineupA,
                sends: trade.a.length,
                receives: trade.b.length,
                after:
                  rosterImpact?.afterA ?? [],
              },
              {
                name: "Team B",
                change: result.lineupB,
                sends: trade.b.length,
                receives: trade.a.length,
                after:
                  rosterImpact?.afterB ?? [],
              },
            ].map(side => {
              const after =
                engine.lineup(side.after);

              return (
                <div
                  key={side.name}
                  style={{
                    marginTop: 14,
                    lineHeight: 1.7,
                  }}
                >
                  <strong>
                    {side.name}:
                  </strong>

                  {" "}
                  {side.change > 0.2
                    ? `Modeled starters improve by ${fmt(side.change)} points per week.`
                    : side.change < -0.2
                      ? `Modeled starters decline by ${fmt(Math.abs(side.change))} points per week.`
                      : "Modeled starter production is approximately unchanged."}

                  {" "}
                  {side.receives > side.sends
                    ? "Receives additional depth but may need to open roster spots."
                    : side.receives < side.sends
                      ? "Consolidates multiple players into fewer roster spots."
                      : "Exchanges an equal number of players."}

                  <p style={{ fontSize: 13 }}>
                    {after.missing.length
                      ? `Unfilled modeled starter slots: ${after.missing.join(", ")}.`
                      : "All modeled starting slots remain filled."}
                  </p>
                </div>
              );
            })}

            <p
              style={{
                fontSize: 13,
                color: "#6c675e",
                marginTop: 14,
              }}
            >
              Model: QB, 2 RB, 2 WR, TE
              and FLEX. Actual roster
              settings, injuries, bye weeks,
              waiver replacements and team
              intent are not verified.
            </p>
       <TradeIntelligencePanel
  players={DEMO_PLAYERS}
  rosterA={rosterA}
  rosterB={rosterB}
  trade={trade}
/>
          </section>

          <section
            style={{
              ...paper,
              marginTop: 18,
            }}
          >
            <h2
              style={{
                fontFamily: "Georgia,serif",
                fontSize: 27,
              }}
            >
              COMMISSIONER RISK REVIEW
            </h2>

            {result.riskFlags.length === 0
              ? (
                <p
                  style={{
                    color: "#197a40",
                    marginTop: 12,
                  }}
                >
                  No configured model
                  risk flags detected.
                </p>
              )
              : (
                <div
                  style={{
                    background: "#fff0c9",
                    padding: 14,
                    marginTop: 12,
                    lineHeight: 1.7,
                  }}
                >
                  {result.riskFlags.map(
                    flag => (
                      <p key={flag}>
                        • {flag}
                      </p>
                    )
                  )}
                </div>
              )}

            <p
              style={{
                fontSize: 13,
                marginTop: 12,
                color: "#6c675e",
              }}
            >
              Risk flags identify potential
              roster problems. They do not
              establish collusion, predatory
              intent or an automatic veto
              beyond the numerical rule.
            </p>
          </section>

          <section
            style={{
              ...paper,
              marginTop: 18,
              borderTop: "4px double #253027",
            }}
          >
            <h2
              style={{
                fontFamily: "Georgia,serif",
                fontSize: 30,
              }}
            >
              THE GOOD FAITH TRADE
            </h2>

            <p
              style={{
                fontFamily: "Georgia,serif",
                fontStyle: "italic",
                margin: "7px 0 14px",
              }}
            >
              Make the deal work.
              Don&apos;t kill the trade.
            </p>

            <p>
              Alternative offers prioritize
              minimal changes, the 25-point
              rule, lineup fit and fewer
              roster risk flags.
            </p>

            <button
              type="button"
              style={{
                ...action,
                marginTop: 16,
              }}
              onClick={() =>
                setShowRecommendations(true)
              }
            >
              FIND GOOD FAITH OFFERS
            </button>

            {showRecommendations && (
              suggestions.length === 0
                ? (
                  <p style={{ marginTop: 16 }}>
                    No passing alternatives
                    found among the tested
                    packages.
                  </p>
                )
                : (
                  <div
                    style={{
                      display: "grid",
                      gap: 12,
                      marginTop: 16,
                    }}
                  >
                    {suggestions.map(
                      (suggestion, i) => (
                        <article
                          key={
                            tradeKey(
                              suggestion.trade
                            )
                          }
                          style={{
                            border:
                              "1px solid #c9bea9",
                            padding: 14,
                            background: "#faf5e9",
                            lineHeight: 1.7,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent:
                                "space-between",
                              gap: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <strong>
                              {i === 0
                                ? "BEST GOOD FAITH OFFER"
                                : `ALTERNATIVE OFFER ${i + 1}`}
                            </strong>

                            <strong
                              style={{
                                color: "#197a40",
                              }}
                            >
                              {fmt(
                                suggestion
                                  .assessment.gap
                              )}
                              {" · ALLOWED"}
                            </strong>
                          </div>

                          <p>
                            <strong>
                              Team A sends:
                            </strong>

                            {" "}
                            {names(
                              suggestion.trade.a
                            )}
                          </p>

                          <p>
                            <strong>
                              Team B sends:
                            </strong>

                            {" "}
                            {names(
                              suggestion.trade.b
                            )}
                          </p>

                          <p
                            style={{
                              fontSize: 13,
                              marginTop: 8,
                            }}
                          >
                            {suggestion.reason}
                          </p>

                          <p
                            style={{
                              fontSize: 13,
                            }}
                          >
                            Weekly lineup impact:
                            Team A
                            {" "}
                            {signed(
                              suggestion
                                .assessment.lineupA
                            )}
                            {", Team B "}
                            {signed(
                              suggestion
                                .assessment.lineupB
                            )}
                          </p>

                          {suggestion.assessment
                            .riskFlags.map(flag => (
                              <p
                                key={flag}
                                style={{
                                  color: "#986522",
                                  fontSize: 12,
                                }}
                              >
                                • {flag}
                              </p>
                            ))}

                          <button
                            type="button"
                            style={{
                              ...action,
                              marginTop: 12,
                            }}
                            onClick={() =>
                              loadSuggestion(
                                suggestion
                              )
                            }
                          >
                            TRY THIS TRADE
                          </button>
                        </article>
                      )
                    )}
                  </div>
                )
            )}
          </section>
        </>
      )}

      <section
        style={{
          marginTop: 35,
          borderTop: "5px double #253027",
          paddingTop: 16,
        }}
      >
        <h2
          style={{
            fontFamily: "Georgia,serif",
            fontSize: 29,
          }}
        >
          SESSION TRADE HISTORY
        </h2>

        <p
          style={{
            fontSize: 13,
            color: "#6c675e",
          }}
        >
          Temporary demonstration evaluations.
          They disappear on refresh and
          are not official approved trades.
        </p>

        {history.length === 0
          ? (
            <p
              style={{
                ...paper,
                marginTop: 12,
              }}
            >
              No saved evaluations yet.
            </p>
          )
          : history.map((item, i) => (
            <div
              key={`${item.date}-${i}`}
              style={{
                ...paper,
                marginTop: 10,
              }}
            >
              <strong>{item.label}</strong>

              <p
                style={{
                  color:
                    item.assessment.allowed
                      ? "#197a40"
                      : "#b02d2d",
                }}
              >
                {fmt(item.assessment.gap)}
                {" · PROVISIONAL "}
                {item.assessment.allowed
                  ? "ALLOWED"
                  : "VETOED"}
              </p>

              <small>{item.date}</small>
            </div>
          ))}
      </section>

      <footer
        style={{
          marginTop: 30,
          padding: 18,
          borderTop: "1px solid #c9bea9",
          fontSize: 12,
          lineHeight: 1.7,
        }}
      >
        <strong>
          TRADE ENGINE {TRADE_RULES.version}
        </strong>

        <p>
          Surplus package discount: 20%.
          Maximum lineup correction:
          8 points. Official rulings
          remain disabled.
        </p>

        <Link href="/">
          Return to League HQ
        </Link>
      </footer>
    </main>
  );
}
