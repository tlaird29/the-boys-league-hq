"use client";

import { useState } from "react";

import {
  paper,
  columns,
  action,
  input,
  heading,
  muted,
  formatBlti,
  signedBlti,
  tableCell,
} from "../unified-styles";

import {
  evaluateExperimentalTeamTrade,
} from "../../../lib/blti-experimental-team-trade";

import {
  recommendExperimentalTrades,
} from "../../../lib/blti-experimental-trade-recommendations";

import type {
  WebsiteTradePlayer,
} from "../../../lib/blti-website-trade";

const MANAGERS = [
  "Tyler Laird",
  "Caleb Burnham",
  "Lane Lehman",
  "Braden Riley",
  "Tyler Gay",
  "Hunter Crownover",
  "Hunter Kovick",
  "Kyler Landa",
  "Cade Burnham",
  "Cody Carpenter",
];

type Catalog = {
  status: "experimental";
  calculatedAt: string;
  season: number;
  throughWeek: number;
  players: WebsiteTradePlayer[];
};

type Side = {
  manager: string;
  roster: string[];
  selected: string[];
};

const emptySide = (): Side => ({
  manager: "",
  roster: [],
  selected: [],
});

export default function ExperimentalTeamsPage() {
  const [catalog, setCatalog] =
    useState<Catalog | null>(null);

  const [a, setA] =
    useState<Side>(emptySide);

  const [b, setB] =
    useState<Side>(emptySide);

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [result, setResult] =
    useState<
      ReturnType<
        typeof evaluateExperimentalTeamTrade
      > | null
    >(null);

  const [suggestions, setSuggestions] =
    useState<
      ReturnType<
        typeof recommendExperimentalTrades
      >
    >([]);

  function clearResult() {
    setResult(null);
    setSuggestions([]);
    setMessage("");
  }

  async function loadCatalog() {
    setLoading(true);
    setCatalog(null);
    setA(emptySide());
    setB(emptySide());
    clearResult();

    try {
      const response = await fetch(
        "/api/trade-hub/experimental",
        { cache: "no-store" }
      );

      const data = await response.json();

      if (
        !response.ok ||
        data.status !== "experimental" ||
        !Array.isArray(data.players)
      ) {
        throw new Error(
          data.reason ||
          "Current grades unavailable."
        );
      }

      setCatalog(data as Catalog);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load valuations."
      );
    } finally {
      setLoading(false);
    }
  }

  function evaluate(
    selectedA = a.selected,
    selectedB = b.selected
  ) {
    clearResult();

    if (!catalog) return;

    if (
      !a.manager ||
      !b.manager ||
      a.manager === b.manager
    ) {
      setMessage(
        "Select two different managers."
      );
      return;
    }

    const teamA = {
      id: a.manager,
      name: a.manager,
      playerIds: a.roster,
    };

    const teamB = {
      id: b.manager,
      name: b.manager,
      playerIds: b.roster,
    };

    const evaluation =
      evaluateExperimentalTeamTrade(
        catalog.players,
        teamA,
        teamB,
        selectedA,
        selectedB,
        catalog.calculatedAt
      );

    setResult(evaluation);

    if (
      evaluation.status !== "calculated"
    ) {
      setMessage(
        evaluation.reason ||
        "Trade unavailable."
      );
      return;
    }

    setSuggestions(
      recommendExperimentalTrades(
        catalog.players,
        teamA,
        teamB,
        selectedA,
        selectedB,
        catalog.calculatedAt
      )
    );
  }

  const players =
    catalog?.players ?? [];

  function playerName(id: string) {
    return players.find(
      player => player.id === id
    )?.name ?? id;
  }

  function renderSide(
    label: string,
    side: Side,
    other: Side,
    update: (value: Side) => void
  ) {
    function change(value: Side) {
      update(value);
      clearResult();
    }

    const available = players
      .filter(player =>
        !side.roster.includes(player.id) &&
        !other.roster.includes(player.id)
      )
      .sort((x, y) =>
        x.name.localeCompare(y.name)
      );

    return (
      <section style={paper}>
        <h2 style={heading}>
          {label}
        </h2>

        <select
          style={input}
          value={side.manager}
          onChange={event =>
            change({
              manager: event.target.value,
              roster: [],
              selected: [],
            })
          }
        >
          <option value="">
            Select manager
          </option>

          {MANAGERS.filter(
            name => name !== other.manager
          ).map(name => (
            <option key={name}>
              {name}
            </option>
          ))}
        </select>

        {side.manager && (
          <>
            <h3>BUILD ROSTER</h3>

            <select
              style={input}
              value=""
              disabled={
                side.roster.length >= 40
              }
              onChange={event => {
                const id = event.target.value;

                if (!id) return;

                change({
                  ...side,
                  roster: [
                    ...side.roster,
                    id,
                  ],
                });
              }}
            >
              <option value="">
                Add rostered player
              </option>

              {available.map(player => (
                <option
                  key={player.id}
                  value={player.id}
                >
                  {player.name}
                  {" · "}
                  {player.position}
                  {" · "}
                  {formatBlti(player.grade)}
                </option>
              ))}
            </select>

            <p style={muted}>
              {side.roster.length} manually
              assigned players.
              Select up to three to trade.
            </p>

            {side.roster.map(id => {
              const player = players.find(
                item => item.id === id
              );

              const selected =
                side.selected.includes(id);

              return (
                <div
                  key={id}
                  style={{
                    borderBottom:
                      "1px solid #ded6c7",
                    padding: "10px 0",
                  }}
                >
                  <label>
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={
                        !selected &&
                        (
                          side.selected.length >= 3 ||
                          player?.grade == null
                        )
                      }
                      onChange={() =>
                        change({
                          ...side,
                          selected: selected
                            ? side.selected.filter(
                                item => item !== id
                              )
                            : [
                                ...side.selected,
                                id,
                              ],
                        })
                      }
                    />

                    {" "}
                    {playerName(id)}
                    {" · "}
                    {player?.position}
                    {" · "}
                    {formatBlti(player?.grade)}
                  </label>

                  <button
                    type="button"
                    style={{
                      marginLeft: 8,
                      cursor: "pointer",
                    }}
                    onClick={() =>
                      change({
                        ...side,
                        roster: side.roster.filter(
                          item => item !== id
                        ),
                        selected: side.selected.filter(
                          item => item !== id
                        ),
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </>
        )}
      </section>
    );
  }

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "28px 18px",
        fontFamily: "Georgia, serif",
        color: "#243026",
      }}
    >
      <header
        style={{
          textAlign: "center",
          borderBottom:
            "3px double #243026",
          paddingBottom: 20,
          marginBottom: 24,
        }}
      >
        <strong>
          THE BOYS LEAGUE HQ
        </strong>

        <h1 style={{ fontSize: 42 }}>
          TEAM TRADE LAB
        </h1>

        <p>
          BOYS LEAGUE TRADE INDEX
        </p>

        <p style={muted}>
          10-Team Redraft · Full PPR ·
          6-Point Passing TDs ·
          25-Point Trade Limit
        </p>

        <a href="/trade-hub">
          RETURN TO TRADE HUB
        </a>
      </header>

      <section style={paper}>
        <h2 style={heading}>
          EXPERIMENTAL TEAM ANALYSIS
        </h2>

        <p>
          Manually assign players to two
          managers to evaluate a hypothetical
          trade using current BLTI grades.
        </p>

        <p style={muted}>
          Rosters are not synchronized with
          Yahoo. Ownership and lineup
          settings are unverified.
          Official rulings are disabled.
        </p>

        <button
          style={action}
          disabled={loading}
          onClick={() => void loadCatalog()}
        >
          {loading
            ? "LOADING BLTI GRADES..."
            : catalog
              ? "RELOAD BLTI GRADES"
              : "LOAD BLTI GRADES"}
        </button>

        {catalog && (
          <p style={muted}>
            {catalog.season} · Week{" "}
            {catalog.throughWeek}
            {" · "}
            Updated{" "}
            {new Date(
              catalog.calculatedAt
            ).toLocaleString()}
          </p>
        )}
      </section>

      {catalog && (
        <>
          <div style={columns}>
            {renderSide(
              "TEAM A SENDS",
              a,
              b,
              setA
            )}

            {renderSide(
              "TEAM B SENDS",
              b,
              a,
              setB
            )}
          </div>

          <button
            style={{
              ...action,
              marginBottom: 18,
            }}
            disabled={
              !a.manager ||
              !b.manager ||
              !a.selected.length ||
              !b.selected.length
            }
            onClick={() => evaluate()}
          >
            EVALUATE TEAM TRADE
          </button>
        </>
      )}

      {message && (
        <p role="alert" style={paper}>
          {message}
        </p>
      )}

      {result?.status === "calculated" &&
        result.assessment && (
          <>
            <section style={paper}>
              <h2 style={heading}>
                TRADE ASSESSMENT
              </h2>

              <div style={columns}>
                <div>
                  <strong>{a.manager} sends</strong>

                  <p>
                    {a.selected.map(
                      playerName
                    ).join(", ")}
                  </p>

                  <h2>
                    {formatBlti(
                      result.assessment.adjustedA
                    )}
                  </h2>
                </div>

                <div>
                  <strong>{b.manager} sends</strong>

                  <p>
                    {b.selected.map(
                      playerName
                    ).join(", ")}
                  </p>

                  <h2>
                    {formatBlti(
                      result.assessment.adjustedB
                    )}
                  </h2>
                </div>
              </div>

              <h3
                style={{
                  color:
                    result.assessment.withinThreshold
                      ? "#21613b"
                      : "#a52b2b",
                }}
              >
                {formatBlti(
                  result.assessment.gap
                )}
                {" POINT GAP · "}
                {result.assessment.withinThreshold
                  ? "WITHIN LIMIT"
                  : "OUTSIDE LIMIT"}
              </h3>

              <p style={muted}>
                Numerical assessment only.
                No waiver addition values.
                Not an official approval or veto.
              </p>
            </section>

            {result.rosterAnalysis && (
              <div style={columns}>
                {[
                  result.rosterAnalysis.teamA,
                  result.rosterAnalysis.teamB,
                ].map(team => (
                  <section
                    key={team.name}
                    style={paper}
                  >
                    <h2 style={heading}>
                      {team.name}
                    </h2>

                    <h3>ROSTER IMPACT</h3>

                    <p>
                      Strengths:{" "}
                      {team.before.strengths.join(", ") ||
                        "None identified"}
                    </p>

                    <p>
                      Needs:{" "}
                      {team.before.needs.join(", ") ||
                        "None identified"}
                    </p>

                    <p style={muted}>
                      Unknown positions:{" "}
                      {team.before.unknownPositions.join(", ") ||
                        "None"}
                    </p>

                    <div
                      style={{
                        overflowX: "auto",
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse:
                            "collapse",
                        }}
                      >
                        <thead>
                          <tr>
                            {[
                              "POS",
                              "BEFORE",
                              "AFTER",
                              "CHANGE",
                            ].map(label => (
                              <th
                                key={label}
                                style={tableCell}
                              >
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody>
                          {team.changes.map(
                            change => (
                              <tr key={change.position}>
                                <td style={tableCell}>
                                  {change.position}
                                </td>

                                <td style={tableCell}>
                                  {formatBlti(change.before)}
                                </td>

                                <td style={tableCell}>
                                  {formatBlti(change.after)}
                                </td>

                                <td
                                  style={{
                                    ...tableCell,
                                    color:
                                      change.difference == null
                                        ? "#706b60"
                                        : change.difference > 0
                                          ? "#21613b"
                                          : change.difference < 0
                                            ? "#a52b2b"
                                            : "#243026",
                                  }}
                                >
                                  {signedBlti(
                                    change.difference
                                  )}
                                </td>
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>
            )}

            <section style={paper}>
              <h2 style={heading}>
                GOOD-FAITH REVIEW
              </h2>

              <p>
                Numerical balance:{" "}
                {result.assessment.withinThreshold
                  ? "Within threshold"
                  : "Outside threshold"}
              </p>

              {result.rosterAnalysis && (
                <p>
                  Positional improvement
                  is identified from the
                  before-and-after roster
                  comparisons above.
                </p>
              )}

              <p style={muted}>
                Competitive balance and
                manager intent require
                commissioner review.
                Incomplete rosters may
                distort these results.
              </p>
            </section>

            <section style={paper}>
              <h2 style={heading}>
                WHAT WOULD MAKE THIS
                TRADE WORK?
              </h2>

              {suggestions.length === 0 && (
                <p>
                  {result.assessment.withinThreshold
                    ? "This package is already within the numerical limit."
                    : "No improving single-player adjustment was found."}
                </p>
              )}

              {suggestions.map(
                (suggestion, index) => (
                  <div
                    key={index}
                    style={{
                      borderTop:
                        "1px solid #c9bea9",
                      padding: "14px 0",
                    }}
                  >
                    <strong>
                      {suggestion.description}
                    </strong>

                    <p>
                      {a.manager}:{" "}
                      {suggestion.a.map(
                        playerName
                      ).join(", ")}
                    </p>

                    <p>
                      {b.manager}:{" "}
                      {suggestion.b.map(
                        playerName
                      ).join(", ")}
                    </p>

                    <p>
                      New gap:{" "}
                      {formatBlti(
                        suggestion.gap
                      )}
                      {" · "}
                      {suggestion.withinThreshold
                        ? "Within limit"
                        : "Outside limit"}
                    </p>

                    <button
                      style={action}
                      onClick={() => {
                        setA({
                          ...a,
                          selected: suggestion.a,
                        });

                        setB({
                          ...b,
                          selected: suggestion.b,
                        });

                        evaluate(
                          suggestion.a,
                          suggestion.b
                        );
                      }}
                    >
                      EVALUATE ALTERNATIVE
                    </button>
                  </div>
                )
              )}
            </section>
          </>
        )}
    </main>
  );
}