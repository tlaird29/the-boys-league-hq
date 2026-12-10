"use client";

import { useMemo, useState } from "react";

type Player = {
  id: string;
  name: string;
  position: string;
  team: string | null;
  active: boolean;
  injuryStatus: string | null;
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
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("ALL");
  const [activeOnly, setActiveOnly] = useState(true);
  const [side, setSide] = useState<Side>("a");
  const [limit, setLimit] = useState(100);

  const [packages, setPackages] = useState<{
    a: string[];
    b: string[];
  }>({
    a: [],
    b: [],
  });

  const index = useMemo(
    () => new Map(
      players.map(player => [player.id, player])
    ),
    [players]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return players
      .filter(player =>
        (!activeOnly ||
          player.active ||
          player.position === "DEF") &&
        (position === "ALL" ||
          player.position === position) &&
        `${player.name} ${player.team ?? ""}`
          .toLowerCase()
          .includes(query)
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name)
      );
  }, [players, search, position, activeOnly]);

  function addPlayer(id: string) {
    if (!index.has(id)) return;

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
        [side]: [...previous[side], id],
      };
    });
  }

  function removePlayer(
    target: Side,
    id: string
  ) {
    setPackages(previous => ({
      ...previous,
      [target]: previous[target].filter(
        playerId => playerId !== id
      ),
    }));
  }

  function renderPackage(target: Side) {
    return (
      <section
        style={{
          ...panel,
          flex: "1 1 280px",
          border: side === target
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
          {packages[target].length}/{MAX_PLAYERS}
          {" players"}
        </p>

        {packages[target].length === 0 && (
          <p>No players selected.</p>
        )}

        {packages[target].map(id => {
          const player = index.get(id);

          if (!player) return null;

          return (
            <div
              key={id}
              style={{
                borderTop: "1px solid #c9c6ba",
                padding: "12px 0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div>
                <strong>{player.name}</strong>

                <div style={{ fontSize: 12 }}>
                  {player.position}
                  {" · "}
                  {player.team ?? "FA"}
                </div>
              </div>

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
      </section>
    );
  }

  return (
    <>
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
        <h2>TRADE PACKAGE PREVIEW</h2>

        <p>
          Player selection only. Live BLTI
          valuations and official trade rulings
          are not yet enabled.
        </p>

        <button
          type="button"
          disabled
          style={{
            ...button,
            opacity: 0.45,
            cursor: "not-allowed",
          }}
        >
          EVALUATE TRADE
        </button>

        {" "}

        <button
          type="button"
          style={button}
          onClick={() => {
            setPackages({ a: [], b: [] });
            setSide("a");
          }}
        >
          RESET TRADE
        </button>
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
            style={{ ...control, flex: 1 }}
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
              "ALL", "QB", "RB",
              "WR", "TE", "K", "DEF",
            ].map(pos => (
              <option key={pos} value={pos}>
                {pos === "DEF" ? "D/ST" : pos}
              </option>
            ))}
          </select>

          <label>
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={event => {
                setActiveOnly(event.target.checked);
                setLimit(100);
              }}
            />
            {" Active players only"}
          </label>
        </div>

        <p aria-live="polite">
          {filtered.length} matching players.
          {" Adding to Side "}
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
                  "INJURY STATUS",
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
              {filtered.slice(0, limit).map(player => {
                const selected =
                  packages.a.includes(player.id) ||
                  packages.b.includes(player.id);

                const full =
                  packages[side].length >= MAX_PLAYERS;

                return (
                  <tr
                    key={player.id}
                    style={{
                      borderBottom:
                        "1px solid #c9c6ba",
                    }}
                  >
                    <td style={{ padding: 10 }}>
                      <strong>{player.name}</strong>
                    </td>

                    <td>
                      {player.position === "DEF"
                        ? "D/ST"
                        : player.position}
                    </td>

                    <td>{player.team ?? "FA"}</td>

                    <td>
                      {player.injuryStatus ??
                        "Not reported"}
                    </td>

                    <td>Pending</td>

                    <td style={{ padding: 8 }}>
                      <button
                        type="button"
                        disabled={selected || full}
                        style={{
                          ...button,
                          opacity:
                            selected || full ? 0.45 : 1,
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
            style={{ ...button, marginTop: 16 }}
            onClick={() =>
              setLimit(previous => previous + 100)
            }
          >
            LOAD MORE PLAYERS
          </button>
        )}
      </section>
    </>
  );
}