"use client";

import {
  useMemo,
  useState,
} from "react";

import type {
  CSSProperties,
} from "react";

import type {
  SandboxPlayer,
} from "../../../lib/blti-trade-sandbox";

type Props = {
  players: SandboxPlayer[];

  initialA: string[];

  initialB: string[];

  maximumPlayersPerSide: number;
};

const panelStyle: CSSProperties = {
  background: "#fffdf6",

  border: "1px solid #bdbbae",

  padding: 16,

  minWidth: 0,
};

const controlStyle: CSSProperties = {
  width: "100%",

  boxSizing: "border-box",

  background: "#ffffff",

  color: "#253027",

  border: "1px solid #aaa99e",

  padding: "10px 12px",

  fontSize: 14,

  borderRadius: 0,
};

const buttonStyle: CSSProperties = {
  background: "#253027",

  color: "#fffdf6",

  border: "1px solid #253027",

  padding: "9px 12px",

  fontWeight: 800,

  cursor: "pointer",
};

export default function SandboxTradeInterface({
  players,

  initialA,

  initialB,

  maximumPlayersPerSide,
}: Props) {
  const index = useMemo(
    () =>
      new Map(
        players.map(
          player => [player.id, player]
        )
      ),

    [players]
  );

  function sanitize(
    ids: string[],
    excluded: string[] = []
  ): string[] {
    return [...new Set(ids)]
      .filter(
        id =>
          index.has(id) &&
          !excluded.includes(id)
      )
      .slice(0, maximumPlayersPerSide);
  }

  const [a, setA] = useState<string[]>(
    () => sanitize(initialA)
  );

  const [b, setB] = useState<string[]>(
    () =>
      sanitize(
        initialB,
        sanitize(initialA)
      )
  );

  const [query, setQuery] =
    useState("");

  const [position, setPosition] =
    useState("ALL");

  const [team, setTeam] =
    useState("ALL");

  const [activeSide, setActiveSide] =
    useState<"A" | "B">("A");

  const teams = useMemo(
    () =>
      [...new Set(
        players.map(player => player.team)
      )].sort(),

    [players]
  );

  const filtered = useMemo(() => {
    const search =
      query.trim().toLowerCase();

    return players.filter(player => {
      const matchesQuery =
        !search ||
        player.name.toLowerCase().includes(search) ||
        player.id.toLowerCase().includes(search);

      const matchesPosition =
        position === "ALL" ||
        player.position === position;

      const matchesTeam =
        team === "ALL" ||
        player.team === team;

      return (
        matchesQuery &&
        matchesPosition &&
        matchesTeam
      );
    });
  }, [
    players,
    query,
    position,
    team,
  ]);

  const selected =
    new Set([...a, ...b]);

  const activeCount =
    activeSide === "A"
      ? a.length
      : b.length;

  const activeFull =
    activeCount >= maximumPlayersPerSide;

  const canEvaluate =
    a.length > 0 &&
    b.length > 0 &&
    a.length <= maximumPlayersPerSide &&
    b.length <= maximumPlayersPerSide &&
    selected.size === a.length + b.length;

  function addPlayer(id: string) {
    if (
      !index.has(id) ||
      selected.has(id) ||
      activeFull
    ) {
      return;
    }

    if (activeSide === "A") {
      setA(current =>
        [...current, id].slice(
          0,
          maximumPlayersPerSide
        )
      );
    } else {
      setB(current =>
        [...current, id].slice(
          0,
          maximumPlayersPerSide
        )
      );
    }
  }

  function removePlayer(
    side: "A" | "B",
    id: string
  ) {
    if (side === "A") {
      setA(current =>
        current.filter(
          playerId => playerId !== id
        )
      );
    } else {
      setB(current =>
        current.filter(
          playerId => playerId !== id
        )
      );
    }
  }

  function renderPackage(
    side: "A" | "B",
    ids: string[]
  ) {
    const rawValue = ids.reduce(
      (total, id) =>
        total + (index.get(id)?.value ?? 0),

      0
    );

    return (
      <section
        style={{
          ...panelStyle,

          flex: "1 1 280px",

          borderTop:
            activeSide === side
              ? "4px solid #253027"
              : "4px solid #bdbbae",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: "Georgia, serif",
            }}
          >
            Side {side}
          </h2>

          <button
            type="button"
            aria-pressed={activeSide === side}
            onClick={() => setActiveSide(side)}
            style={{
              ...buttonStyle,

              background:
                activeSide === side
                  ? "#253027"
                  : "#e7e5dc",

              color:
                activeSide === side
                  ? "#fffdf6"
                  : "#253027",
            }}
          >
            {activeSide === side
              ? "SELECTING"
              : `SELECT SIDE ${side}`}
          </button>
        </div>

        <p
          style={{
            fontSize: 13,
          }}
        >
          Players sent: {ids.length}/
          {maximumPlayersPerSide}
        </p>

        {ids.length === 0 && (
          <div
            style={{
              border: "1px dashed #bdbbae",
              padding: 24,
              textAlign: "center",
              color: "#66695e",
            }}
          >
            Select players from the catalog.
          </div>
        )}

        {ids.map(id => {
          const player = index.get(id);

          if (!player) {
            return null;
          }

          return (
            <div
              key={id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                borderTop: "1px solid #dedbd1",
                padding: "12px 0",
              }}
            >
              <div>
                <strong>
                  {player.name}
                </strong>

                <div
                  style={{
                    fontSize: 12,
                    color: "#66695e",
                  }}
                >
                  {player.position}
                  {" · "}
                  {player.team}
                </div>
              </div>

              <strong>
                {player.value.toFixed(2)}
              </strong>

              <button
                type="button"
                aria-label={`Remove ${player.name} from side ${side}`}
                onClick={() =>
                  removePlayer(side, id)
                }
                style={{
                  background: "transparent",
                  border: "1px solid #bdbbae",
                  color: "#9c3030",
                  padding: "6px 10px",
                  cursor: "pointer",
                }}
              >
                Remove
              </button>
            </div>
          );
        })}

        <div
          style={{
            borderTop: "2px solid #253027",
            marginTop: 18,
            paddingTop: 12,
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            fontWeight: 900,
          }}
        >
          <span>Raw package value</span>

          <span>
            {rawValue.toFixed(2)}
          </span>
        </div>
      </section>
    );
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {renderPackage("A", a)}

        {renderPackage("B", b)}
      </div>

      <section style={panelStyle}>
        <h2
          style={{
            fontFamily: "Georgia, serif",
            marginTop: 0,
          }}
        >
          Fictional Player Catalog
        </h2>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <label
            style={{
              flex: "2 1 220px",
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            SEARCH PLAYERS

            <input
              type="search"
              value={query}
              placeholder="Search fictional players..."
              onChange={event =>
                setQuery(event.target.value)
              }
              style={{
                ...controlStyle,
                marginTop: 6,
              }}
            />
          </label>

          <label
            style={{
              flex: "1 1 120px",
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            POSITION

            <select
              value={position}
              onChange={event =>
                setPosition(event.target.value)
              }
              style={{
                ...controlStyle,
                marginTop: 6,
              }}
            >
              <option value="ALL">
                All positions
              </option>

              {["QB", "RB", "WR", "TE"].map(
                item => (
                  <option
                    key={item}
                    value={item}
                  >
                    {item}
                  </option>
                )
              )}
            </select>
          </label>

          <label
            style={{
              flex: "1 1 120px",
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            TEST TEAM

            <select
              value={team}
              onChange={event =>
                setTeam(event.target.value)
              }
              style={{
                ...controlStyle,
                marginTop: 6,
              }}
            >
              <option value="ALL">
                All test teams
              </option>

              {teams.map(item => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p
          aria-live="polite"
          style={{
            fontSize: 13,
            margin: "16px 0",
          }}
        >
          {filtered.length} fictional players found.
          {" · "}
          Adding to Side {activeSide}.
          {" · "}
          {activeFull
            ? "Package is full."
            : `${maximumPlayersPerSide - activeCount} slots remaining.`}
        </p>

        <div
          style={{
            maxHeight: 420,
            overflow: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 13,
              textAlign: "left",
            }}
          >
            <thead
              style={{
                position: "sticky",
                top: 0,
                background: "#253027",
                color: "#fffdf6",
              }}
            >
              <tr>
                {[
                  "Player",
                  "POS",
                  "Team",
                  "BLTI",
                  "Action",
                ].map(label => (
                  <th
                    key={label}
                    style={{
                      padding: 10,
                    }}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered.map(player => {
                const alreadySelected =
                  selected.has(player.id);

                const disabled =
                  alreadySelected ||
                  activeFull;

                return (
                  <tr
                    key={player.id}
                    style={{
                      borderBottom:
                        "1px solid #dedbd1",
                    }}
                  >
                    <td style={{ padding: 10 }}>
                      <strong>
                        {player.name}
                      </strong>

                      <div
                        style={{
                          fontSize: 11,
                          color: "#66695e",
                        }}
                      >
                        Simulated confidence:{" "}
                        {player.identityConfidence}%
                      </div>
                    </td>

                    <td>
                      {player.position}
                    </td>

                    <td>
                      {player.team}
                    </td>

                    <td>
                      <strong>
                        {player.value.toFixed(2)}
                      </strong>
                    </td>

                    <td style={{ padding: 8 }}>
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`Add ${player.name} to side ${activeSide}`}
                        onClick={() =>
                          addPlayer(player.id)
                        }
                        style={{
                          ...buttonStyle,

                          opacity:
                            disabled ? 0.45 : 1,

                          cursor:
                            disabled
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        {alreadySelected
                          ? "Selected"
                          : `Add to ${activeSide}`}
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      padding: 24,
                      textAlign: "center",
                    }}
                  >
                    No matching fictional players.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <form
        action="/trade-hub/sandbox#sandbox-result"
        method="get"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 12,
          marginTop: 20,
        }}
      >
        <input
          type="hidden"
          name="a"
          value={a.join(",")}
        />

        <input
          type="hidden"
          name="b"
          value={b.join(",")}
        />

        <input
          type="hidden"
          name="evaluate"
          value="1"
        />

        <button
          type="submit"
          disabled={!canEvaluate}
          style={{
            ...buttonStyle,

            padding: "14px 24px",

            opacity:
              canEvaluate ? 1 : 0.45,

            cursor:
              canEvaluate
                ? "pointer"
                : "not-allowed",
          }}
        >
          EVALUATE FICTIONAL TRADE
        </button>

        <a
          href="/trade-hub/sandbox"
          style={{
            ...buttonStyle,

            background: "#fffdf6",

            color: "#253027",

            textDecoration: "none",
          }}
        >
          RESET TRADE
        </a>

        {!canEvaluate && (
          <span
            style={{
              fontSize: 12,
              color: "#66695e",
            }}
          >
            Select at least one player per side.
          </span>
        )}
      </form>

      <p
        style={{
          fontSize: 12,
          color: "#66695e",
        }}
      >
        Package discounts are calculated by the server
        when you submit the trade. Editing a package
        requires submitting a new evaluation.
      </p>
    </div>
  );
}