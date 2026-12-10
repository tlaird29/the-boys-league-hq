"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  evaluateWebsiteTrade,
  type WebsiteTradePlayer,
} from "../../../lib/blti-website-trade";

type Player = {
  id: string;
  name: string;
  position: string;
  team: string | null;
  active: boolean;
  injuryStatus: string | null;
};

type Grade = WebsiteTradePlayer & {
  positionalRank: number | null;
  overallRank: number | null;
  estimatedPointsPerGame: number | null;
  externalSourceCount: number;
};

type Catalog = {
  status: "experimental";
  season: number;
  throughWeek: number;
  calculatedAt: string;
  valuedPlayerCount: number;
  players: Grade[];
};

type Side = "a" | "b";

const MAX_PLAYERS = 3;

const panel = {
  background: "#f8f5eb",
  border: "1px solid #c9c6ba",
  padding: 18,
  marginBottom: 20,
};

const button = {
  background: "#243026",
  color: "#fffdf6",
  border: "1px solid #243026",
  padding: "9px 14px",
  fontWeight: 800,
  cursor: "pointer",
} as const;

const control = {
  padding: 10,
  border: "1px solid #c9c6ba",
  background: "#fffdf6",
  color: "#243026",
  minWidth: 120,
};

export default function PlayerSelector({
  players,
}: {
  players: Player[];
}) {
  const [search, setSearch] =
    useState("");

  const [position, setPosition] =
    useState("ALL");

  const [activeOnly, setActiveOnly] =
    useState(true);

  const [gradedOnly, setGradedOnly] =
    useState(false);

  const [side, setSide] =
    useState<Side>("a");

  const [limit, setLimit] =
    useState(100);

  const [catalog, setCatalog] =
    useState<Catalog | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [result, setResult] =
    useState<
      ReturnType<
        typeof evaluateWebsiteTrade
      > | null
    >(null);

  const [packages, setPackages] =
    useState<{
      a: string[];
      b: string[];
    }>({
      a: [],
      b: [],
    });

  const index = useMemo(
    () => new Map(
      players.map(player => [
        player.id,
        player,
      ])
    ),
    [players]
  );

  const grades = useMemo(
    () => new Map(
      (catalog?.players ?? []).map(
        player => [
          player.id,
          player,
        ]
      )
    ),
    [catalog]
  );

  async function loadGrades() {
    setLoading(true);
    setError("");
    setResult(null);
    setCatalog(null);

    try {
      const response = await fetch(
        "/api/trade-hub/experimental",
        {
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (
        !response.ok ||
        data.status !== "experimental" ||
        !Array.isArray(data.players)
      ) {
        throw new Error(
          data.reason ??
          "Live BLTI grades unavailable."
        );
      }

      setCatalog(data);
      setGradedOnly(true);
      setLimit(100);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to load grades."
      );
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return players
      .filter(player =>
        (
          !activeOnly ||
          player.active ||
          player.position === "DEF"
        ) &&
        (
          !gradedOnly ||
          (
            grades.has(player.id) &&
            grades.get(player.id)?.grade !== null
          )
        ) &&
        (
          position === "ALL" ||
          player.position === position
        ) &&
        `${player.name} ${player.team ?? ""}`
          .toLowerCase()
          .includes(query)
      )
      .sort((a, b) =>
        (
          grades.get(b.id)?.grade ?? -1
        ) -
        (
          grades.get(a.id)?.grade ?? -1
        ) ||
        a.name.localeCompare(b.name)
      );
  }, [
    players,
    search,
    position,
    activeOnly,
    gradedOnly,
    grades,
  ]);

  function addPlayer(id: string) {
    if (!index.has(id)) return;

    setResult(null);

    setPackages(previous => {
      if (
        previous.a.includes(id) ||
        previous.b.includes(id) ||
        previous[side].length >= MAX_PLAYERS
      ) {
        return previous;
      }

      return {
        ...previous,
        [side]: [
          ...previous[side],
          id,
        ],
      };
    });
  }

  function removePlayer(
    target: Side,
    id: string
  ) {
    setResult(null);

    setPackages(previous => ({
      ...previous,
      [target]:
        previous[target].filter(
          playerId => playerId !== id
        ),
    }));
  }

  function evaluate() {
    if (!catalog) return;

    setResult(
      evaluateWebsiteTrade(
        catalog.players,
        packages.a,
        packages.b,
        catalog.calculatedAt
      )
    );
  }

  const canEvaluate =
    catalog !== null &&
    !loading &&
    packages.a.length > 0 &&
    packages.b.length > 0 &&
    [...packages.a, ...packages.b]
      .every(id => {
        const grade = grades.get(id)?.grade;

        return (
          typeof grade === "number" &&
          Number.isFinite(grade)
        );
      });

  function renderPackage(target: Side) {
    const selected = packages[target];

    const raw = selected.reduce(
      (sum, id) =>
        sum + (grades.get(id)?.grade ?? 0),
      0
    );

    const complete =
      selected.length > 0 &&
      selected.every(id =>
        typeof grades.get(id)?.grade ===
          "number"
      );

    return (
      <section
        style={{
          ...panel,
          flex: "1 1 280px",
          border:
            side === target
              ? "2px solid #243026"
              : "1px solid #c9c6ba",
        }}
      >
        <h2>
          SIDE {target.toUpperCase()} SENDS
        </h2>

        <button
          type="button"
          style={button}
          onClick={() => setSide(target)}
        >
          {side === target
            ? "SELECTING PLAYERS"
            : "SELECT THIS SIDE"}
        </button>

        <p>
          {selected.length}/{MAX_PLAYERS}
          {" players"}
        </p>

        {selected.map(id => {
          const player = index.get(id);
          const valuation = grades.get(id);

          if (!player) return null;

          return (
            <div
              key={id}
              style={{
                borderTop:
                  "1px solid #c9c6ba",
                padding: "12px 0",
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div>
                <strong>
                  {player.name}
                </strong>

                <div style={{ fontSize: 12 }}>
                  {player.position}
                  {" · "}
                  {player.team ?? "FA"}
                  {valuation?.positionalRank
                    ? ` · ${player.position}${valuation.positionalRank}`
                    : ""}
                </div>
              </div>

              <strong>
                {valuation?.grade
                  ?.toFixed(1) ?? "—"}
              </strong>

              <button
                type="button"
                onClick={() =>
                  removePlayer(target, id)
                }
              >
                Remove
              </button>
            </div>
          );
        })}

        {selected.length === 0 && (
          <p>No players selected.</p>
        )}

        <h3>
          RAW BLTI TOTAL:{" "}
          {complete
            ? raw.toFixed(1)
            : "—"}
        </h3>
      </section>
    );
  }

  return (
    <>
      <section style={panel}>
        <h2>LIVE BLTI VALUATIONS</h2>

        <p>
          Experimental grades based on
          NFL production, positional dominance
          and external valuation evidence.
        </p>

        <button
          type="button"
          style={button}
          disabled={loading}
          onClick={loadGrades}
        >
          {loading
            ? "CALCULATING GRADES..."
            : catalog
              ? "REFRESH BLTI GRADES"
              : "LOAD LIVE BLTI GRADES"}
        </button>

        {error && (
          <p role="alert"
            style={{ color: "#9b2226" }}
          >
            {error}
          </p>
        )}

        {catalog && (
          <>
            <h3>
              {catalog.valuedPlayerCount}
              {" VALUED PLAYERS"}
            </h3>

            <p>
              Season {catalog.season}
              {" · Through Week "}
              {catalog.throughWeek}
            </p>

            <p>
              Calculated:{" "}
              {new Date(
                catalog.calculatedAt
              ).toLocaleString()}
            </p>
          </>
        )}

        <p>
          Official rulings disabled.
          Historical calibration and
          roster ownership remain unverified.
        </p>

        <small>
          External evidence:{" "}
          <a href="https://fantasycalc.com">
            FantasyCalc
          </a>
          {" · "}
          <a href="https://statsguyfantasy.com">
            Stats Guy Fantasy
          </a>
          {" · "}
          <a href="https://www.autodrafters.com">
            AutoDrafters
          </a>
          {" · nflverse · Sleeper · DynastyProcess"}
        </small>
      </section>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        {renderPackage("a")}
        {renderPackage("b")}
      </div>

      <section style={panel}>
        <h2>TRADE EVALUATION</h2>

        <p>
          Maximum adjusted trade difference:
          {" 25 BLTI points."}
          {" No waiver addition values."}
        </p>

        <button
          type="button"
          disabled={!canEvaluate}
          style={{
            ...button,
            opacity:
              canEvaluate ? 1 : 0.45,
          }}
          onClick={evaluate}
        >
          EVALUATE TRADE
        </button>

        {" "}

        <button
          type="button"
          style={button}
          onClick={() => {
            setPackages({
              a: [],
              b: [],
            });

            setSide("a");
            setResult(null);
          }}
        >
          RESET TRADE
        </button>

        {!canEvaluate && (
          <p>
            Load grades and select at least
            one valued player on each side.
          </p>
        )}

        {result?.status === "unavailable" && (
          <p role="alert">
            {result.reason}
          </p>
        )}

        {result?.assessment && (
          <div
            style={{
              marginTop: 20,
              borderTop:
                "3px double #243026",
              paddingTop: 16,
            }}
          >
            <h2
              style={{
                color:
                  result.assessment
                    .withinThreshold
                    ? "#246b35"
                    : "#9b2226",
              }}
            >
              {result.assessment
                .withinThreshold
                ? "WITHIN TRADE LIMIT"
                : "OUTSIDE TRADE LIMIT"}
            </h2>

            <div
              style={{
                display: "flex",
                gap: 24,
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong>SIDE A</strong>
                <h2>
                  {result.assessment
                    .adjustedA.toFixed(1)}
                </h2>
              </div>

              <div>
                <strong>SIDE B</strong>
                <h2>
                  {result.assessment
                    .adjustedB.toFixed(1)}
                </h2>
              </div>

              <div>
                <strong>TRADE GAP</strong>
                <h2>
                  {result.assessment
                    .gap.toFixed(1)}
                  {" / 25"}
                </h2>
              </div>
            </div>

            <p>
              Side A package discount:{" "}
              {result.assessment
                .packageDiscountA.toFixed(1)}
            </p>

            <p>
              Side B package discount:{" "}
              {result.assessment
                .packageDiscountB.toFixed(1)}
            </p>

            <p>
              {result.assessment.favoredSide
                ? `Numerically favored recipient: Side ${result.assessment.favoredSide}.`
                : "Both packages have equal adjusted value."}
            </p>

            <p>
              {result.assessment.goodFaith}
            </p>

            <p>
              <strong>
                Experimental result only.
              </strong>
              {" This is not an official approval or veto."}
            </p>
          </div>
        )}
      </section>

      <section style={panel}>
        <h2>SEARCH NFL PLAYERS</h2>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            alignItems: "center",
          }}
        >
          <input
            type="search"
            aria-label="Search NFL players"
            placeholder="Search player or team"
            style={{
              ...control,
              flex: 1,
            }}
            value={search}
            onChange={event => {
              setSearch(event.target.value);
              setLimit(100);
            }}
          />

          <select
            aria-label="Filter by position"
            style={control}
            value={position}
            onChange={event => {
              setPosition(event.target.value);
              setLimit(100);
            }}
          >
            {[
              "ALL",
              "QB",
              "RB",
              "WR",
              "TE",
              "K",
              "DEF",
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

          <label>
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={event => {
                setActiveOnly(
                  event.target.checked
                );
                setLimit(100);
              }}
            />
            {" Active players only"}
          </label>

          <label>
            <input
              type="checkbox"
              checked={gradedOnly}
              disabled={!catalog}
              onChange={event => {
                setGradedOnly(
                  event.target.checked
                );
                setLimit(100);
              }}
            />
            {" Valued players only"}
          </label>
        </div>

        <p aria-live="polite">
          {filtered.length}
          {" matching players. Adding to Side "}
          {side.toUpperCase()}.
        </p>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
              fontSize: 13,
            }}
          >
            <thead
              style={{
                background: "#243026",
                color: "#fffdf6",
              }}
            >
              <tr>
                {[
                  "PLAYER",
                  "POS",
                  "TEAM",
                  "INJURY",
                  "RANK",
                  "BLTI",
                  "ACTION",
                ].map(label => (
                  <th
                    key={label}
                    style={{ padding: 10 }}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered
                .slice(0, limit)
                .map(player => {
                  const valuation =
                    grades.get(player.id);

                  const selected =
                    packages.a.includes(
                      player.id
                    ) ||
                    packages.b.includes(
                      player.id
                    );

                  const full =
                    packages[side].length >=
                    MAX_PLAYERS;

                  return (
                    <tr
                      key={player.id}
                      style={{
                        borderBottom:
                          "1px solid #c9c6ba",
                      }}
                    >
                      <td style={{ padding: 10 }}>
                        <strong>
                          {player.name}
                        </strong>
                      </td>

                      <td>
                        {player.position === "DEF"
                          ? "D/ST"
                          : player.position}
                      </td>

                      <td>
                        {player.team ?? "FA"}
                      </td>

                      <td>
                        {player.injuryStatus ??
                          "Not reported"}
                      </td>

                      <td>
                        {valuation?.positionalRank
                          ? `${player.position}${valuation.positionalRank}`
                          : "—"}
                      </td>

                      <td>
                        <strong>
                          {valuation?.grade
                            ?.toFixed(1) ??
                            "Pending"}
                        </strong>
                      </td>

                      <td style={{ padding: 8 }}>
                        <button
                          type="button"
                          disabled={
                            selected || full
                          }
                          style={{
                            ...button,
                            opacity:
                              selected || full
                                ? 0.45
                                : 1,
                          }}
                          onClick={() =>
                            addPlayer(player.id)
                          }
                        >
                          {selected
                            ? "Selected"
                            : `Add to ${side.toUpperCase()}`}
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <p>No matching players.</p>
        )}

        {filtered.length > limit && (
          <button
            type="button"
            style={{
              ...button,
              marginTop: 16,
            }}
            onClick={() =>
              setLimit(
                previous => previous + 100
              )
            }
          >
            LOAD MORE PLAYERS
          </button>
        )}
      </section>
    </>
  );
}