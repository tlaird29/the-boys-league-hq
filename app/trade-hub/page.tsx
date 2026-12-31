
"use client";

import {
  useEffect,
  useState,
  useRef,
} from "react";

import type {
  BltiUnifiedPlayer,
} from "../../lib/blti-unified-pipeline";

import type {
  BltiUnifiedTeam,
} from "../../lib/blti-unified-snapshot";

import type {
  BltiTradeSuggestion,
} from "../../lib/blti-unified-trade-suggestions";

import type {
  Trade,
} from "../../lib/trade-engine";

import UnifiedTeamSelector
  from "./unified-team-selector";

import UnifiedTradeResults, {
  type UnifiedTradeAssessment,
} from "./unified-trade-results";

import {
  paper,
  columns,
  action,
  input,
  heading,
  muted,
  formatBlti,
} from "./unified-styles";

type Catalog = {
  status: "ready";
  snapshotId: string;
  season: number;
  throughWeek: number;
  calculatedAt: string;
  players: BltiUnifiedPlayer[];
  teams: BltiUnifiedTeam[];
  historicalCalibrationVerified: boolean;
};

type Result = {
  assessment: UnifiedTradeAssessment;
  suggestions: BltiTradeSuggestion[];
};

type SavedTrade = {
  date: string;
  teamA: string;
  teamB: string;
  playersA: string;
  playersB: string;
  gap: number;
  withinThreshold: boolean;
};

const API = "/api/trade-hub/unified";

export default function TradeHubPage() {
  const [catalog, setCatalog] =
    useState<Catalog | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [teamA, setTeamA] =
    useState("");

  const [teamB, setTeamB] =
    useState("");

  const [trade, setTrade] =
    useState<Trade>({
      a: [],
      b: [],
    });

  const [result, setResult] =
    useState<Result | null>(null);

  const [history, setHistory] =
    useState<SavedTrade[]>([]);

  const [search, setSearch] =
    useState("");

  const [position, setPosition] =
    useState("ALL");

  const [showCatalog, setShowCatalog] =
    useState(false);

  const generation = useRef(0);

  async function loadCatalog() {
    const current =
      ++generation.current;

    setLoading(true);
    setBusy(false);
    setMessage("");
    setCatalog(null);
    setResult(null);
    setTeamA("");
    setTeamB("");
    setTrade({
      a: [],
      b: [],
    });

    try {
      const response = await fetch(
        API,
        {
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (
        current !== generation.current
      ) {
        return;
      }

      if (
        !response.ok ||
        data.status !== "ready" ||
        !Array.isArray(data.players) ||
        !Array.isArray(data.teams)
      ) {
        setMessage(
          data.reason ||
          "Verified live BLTI valuations are unavailable."
        );
        return;
      }

      setCatalog(data as Catalog);

    } catch {
      if (
        current === generation.current
      ) {
        setMessage(
          "Unable to load current BLTI valuations."
        );
      }
    } finally {
      if (
        current === generation.current
      ) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadCatalog();

    return () => {
      generation.current++;
    };
  }, []);

  function changeTeam(
    side: "a" | "b",
    id: string
  ) {
    if (!catalog || busy || (id && (
      !catalog.teams.some(team => team.id === id) ||
      id === (side === "a" ? teamB : teamA)
    ))) return;

    generation.current++;
    if (side === "a") {
      setTeamA(id);
    } else {
      setTeamB(id);
    }

    setTrade(previous => ({
      ...previous,
      [side]: [],
    }));

    setResult(null);
    setMessage("");
  }

  function changePlayers(
    side: "a" | "b",
    ids: string[]
  ) {
    if (busy || (ids.length > 0 && !validSelection(side, ids))) return;
    generation.current++;
    setTrade(previous => ({
      ...previous,
      [side]: ids,
    }));

    setResult(null);
    setMessage("");
  }

  function teamName(id: string) {
    return catalog?.teams.find(
      team => team.id === id
    )?.name ?? id;
  }

  function playerNames(ids: string[]) {
    return ids.map(
      id =>
        catalog?.players.find(
          player => player.id === id
        )?.name ?? id
    ).join(", ");
  }

  function validSelection(side: "a" | "b", ids: string[]) {
    const team = catalog?.teams.find(
      row => row.id === (side === "a" ? teamA : teamB)
    );
    return !!team && ids.length >= 1 && ids.length <= 3 &&
      new Set(ids).size === ids.length &&
      ids.every(id => team.playerIds.includes(id) &&
        catalog?.players.some(player => player.id === id &&
          player.grade !== null && Number.isFinite(player.grade) &&
          player.confidence !== "unavailable"));
  }

  async function evaluate(
    selection = trade
  ) {
    if (
      !catalog ||
      !teamA ||
      !teamB ||
      teamA === teamB ||
      !validSelection("a", selection.a) ||
      !validSelection("b", selection.b) ||
      busy
    ) {
      return;
    }

    const current =
      ++generation.current;

    setBusy(true);
    setMessage("");
    setResult(null);

    try {
      const response = await fetch(
        API,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            snapshotId:
              catalog.snapshotId,

            teamA,
            teamB,

            a: selection.a,
            b: selection.b,
          }),
        }
      );

      const data = await response.json();

      if (
        current !== generation.current
      ) {
        return;
      }

      if (
        !response.ok ||
        data.status !== "calculated" ||
        !data.assessment
      ) {
        setMessage(
          data.reason ||
          data.error ||
          "Trade evaluation unavailable."
        );

        return;
      }

      setResult({
        assessment: data.assessment,

        suggestions:
          Array.isArray(data.suggestions)
            ? data.suggestions
            : [],
      });

    } catch {
      if (
        current === generation.current
      ) {
        setMessage(
          "Unable to evaluate this trade."
        );
      }
    } finally {
      if (
        current === generation.current
      ) {
        setBusy(false);
      }
    }
  }

  function applyAlternative(
    alternative: Trade
  ) {
    if (busy || !validSelection("a", alternative.a) ||
      !validSelection("b", alternative.b)) return;
    setTrade(alternative);
    setResult(null);
    void evaluate(alternative);
  }

  function saveAssessment() {
    if (!result) return;

    setHistory(previous => [
      {
        date:
          new Date().toLocaleString(),

        teamA: teamName(teamA),

        teamB: teamName(teamB),

        playersA:
          playerNames(trade.a),

        playersB:
          playerNames(trade.b),

        gap: result.assessment.gap,

        withinThreshold:
          result.assessment.withinThreshold,
      },

      ...previous,
    ].slice(0, 50));
  }

  const filteredPlayers =
    (catalog?.players ?? [])
      .filter(
        player =>
          (
            position === "ALL" ||
            player.position === position
          ) &&
          (
            `${player.name} ${player.team}`
              .toLowerCase()
              .includes(
                search.trim().toLowerCase()
              )
          )
      )
      .sort(
        (a, b) =>
          (b.grade ?? -1) -
          (a.grade ?? -1) ||
          a.name.localeCompare(b.name)
      );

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
      <div
        style={{
          textAlign: "center",
          borderBottom:
            "3px double #243026",
          marginBottom: 22,
          paddingBottom: 18,
        }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: 3,
            fontWeight: 800,
          }}
        >
          THE BOYS LEAGUE HQ
        </div>

        <h1
          style={{
            fontSize:
              "clamp(36px,7vw,64px)",
            margin: "10px 0",
          }}
        >
          THE TRADE HUB
        </h1>

        <strong>
          BOYS LEAGUE TRADE INDEX
        </strong>

        <p style={muted}>
          10-Team Redraft · Full PPR ·
          6-Point Passing TDs ·
          25.0-Point Trade Limit
        </p>
      </div>

      {loading && (
        <section style={paper}>
          Loading verified league valuations...
        </section>
      )}

      {!loading && !catalog && (
        <section style={paper}>
          <h2 style={heading}>
            LIVE VALUATIONS UNAVAILABLE
          </h2>

          <p>
            {message ||
              "Verified player values are not yet available."}
          </p>

          <p style={muted}>
            The Trade Hub will use verified
            current-season player values
            and verified league rosters.
            No fictional values will be substituted. No waiver additions are used.
          </p>

          <button
            style={action}
            onClick={() =>
              void loadCatalog()
            }
          >
            CHECK AVAILABILITY
          </button>
        </section>
      )}

      {catalog && (
        <>
          <section style={paper}>
            <strong>
              {catalog.season} SEASON
              {" · "}
              THROUGH WEEK {catalog.throughWeek}
            </strong>

            <p style={muted}>
              Updated:{" "}
              {new Date(
                catalog.calculatedAt
              ).toLocaleString()}
            </p>

            {!catalog.historicalCalibrationVerified && (
              <p style={muted}>
                Historical calibration is pending.
                Assessments are experimental.
              </p>
            )}

            <button
              style={action}
              disabled={busy}
              onClick={() =>
                void loadCatalog()
              }
            >
              REFRESH VALUATIONS
            </button>
          </section>

          <div style={columns}>
            <UnifiedTeamSelector
              label="TEAM A SENDS"
              teams={catalog.teams}
              players={catalog.players}
              teamId={teamA}
              excludedTeamId={teamB}
              selected={trade.a}
              disabled={busy}
              onTeamChange={id =>
                changeTeam("a", id)
              }
              onSelectionChange={ids =>
                changePlayers("a", ids)
              }
            />

            <UnifiedTeamSelector
              label="TEAM B SENDS"
              teams={catalog.teams}
              players={catalog.players}
              teamId={teamB}
              excludedTeamId={teamA}
              selected={trade.b}
              disabled={busy}
              onTeamChange={id =>
                changeTeam("b", id)
              }
              onSelectionChange={ids =>
                changePlayers("b", ids)
              }
            />
          </div>

          <div
            style={{
              textAlign: "center",
              marginBottom: 24,
            }}
          >
            <button
              style={{
                ...action,
                opacity:
                  busy ||
                  !teamA ||
                  !teamB ||
                  trade.a.length === 0 ||
                  trade.b.length === 0
                    ? 0.5
                    : 1,
              }}
              disabled={
                busy ||
                !teamA ||
                !teamB ||
                trade.a.length === 0 ||
                trade.b.length === 0
              }
              onClick={() =>
                void evaluate()
              }
            >
              {busy
                ? "EVALUATING TRADE..."
                : "EVALUATE TRADE"}
            </button>
          </div>

          {message && (
            <p
              role="alert"
              style={paper}
            >
              {message}
            </p>
          )}

          {result && (
            <>
              <UnifiedTradeResults
                assessment={result.assessment}
                suggestions={result.suggestions}
                teamA={teamName(teamA)}
                teamB={teamName(teamB)}
                disabled={busy}
                onApply={applyAlternative}
              />

              <button
                style={{
                  ...action,
                  marginBottom: 18,
                }}
                onClick={saveAssessment}
              >
                SAVE ASSESSMENT FOR THIS SESSION
              </button>
            </>
          )}

          <section style={paper}>
            <h2 style={heading}>
              BLTI PLAYER VALUE DATABASE
            </h2>

            <button
              style={action}
              onClick={() =>
                setShowCatalog(
                  previous => !previous
                )
              }
            >
              {showCatalog
                ? "HIDE PLAYER DATABASE"
                : "VIEW PLAYER DATABASE"}
            </button>

            {showCatalog && (
              <>
                <div
                  style={{
                    ...columns,
                    margin: "16px 0",
                  }}
                >
                  <input
                    style={input}
                    placeholder="Search players or NFL teams"
                    value={search}
                    onChange={event =>
                      setSearch(
                        event.target.value
                      )
                    }
                  />

                  <select
                    style={input}
                    value={position}
                    onChange={event =>
                      setPosition(
                        event.target.value
                      )
                    }
                  >
                    {[
                      "ALL", "QB", "RB",
                      "WR", "TE", "K", "DEF",
                    ].map(pos => (
                      <option
                        key={pos}
                        value={pos}
                      >
                        {pos === "DEF"
                          ? "D/ST"
                          : pos}
                      </option>
                    ))}
                  </select>
                </div>

                <p style={muted}>
                  {filteredPlayers.length}
                  {" "}matching players
                </p>

                <div
                  style={{
                    overflowX: "auto",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: 13,
                    }}
                  >
                    <thead>
                      <tr>
                        <th>PLAYER</th>
                        <th>POS</th>
                        <th>TEAM</th>
                        <th>BLTI</th>
                        <th>CONFIDENCE</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredPlayers.map(
                        player => (
                          <tr
                            key={player.id}
                            style={{
                              borderBottom:
                                "1px solid #ded6c7",
                            }}
                          >
                            <td style={{ padding: 8 }}>
                              {player.name}
                            </td>

                            <td>
                              {player.position === "DEF"
                                ? "D/ST"
                                : player.position}
                            </td>

                            <td>{player.team}</td>

                            <td>
                              <strong>
                                {formatBlti(
                                  player.grade
                                )}
                              </strong>
                            </td>

                            <td>
                              {player.confidence}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}

      <p style={muted}>
        Supplemental comparison source:{" "}
        <a
          href="https://thetradecalc.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          Values by TheTradeCalc
        </a>
        {" · Supplemental comparison only; excluded from BLTI grades."}
      </p>

      <section style={paper}>
        <h2 style={heading}>
          SAVED TRADE ASSESSMENTS
        </h2>

        <p style={muted}>
          Session history only. These are not
          approved or completed league trades.
        </p>

        {history.length === 0 && (
          <p>No saved assessments.</p>
        )}

        {history.map(
          (entry, index) => (
            <div
              key={index}
              style={{
                borderTop:
                  "1px solid #c9bea9",
                padding: "12px 0",
              }}
            >
              <div style={muted}>
                {entry.date}
              </div>

              <p>
                <strong>{entry.teamA}</strong>
                {" sends "}
                {entry.playersA}
              </p>

              <p>
                <strong>{entry.teamB}</strong>
                {" sends "}
                {entry.playersB}
              </p>

              <strong
                style={{
                  color:
                    entry.withinThreshold
                      ? "#21613b"
                      : "#a52b2b",
                }}
              >
                {formatBlti(entry.gap)}
                {" · "}
                {entry.withinThreshold
                  ? "Within limit"
                  : "Outside limit"}
              </strong>
            </div>
          )
        )}
      </section>
    </main>
  );
}
