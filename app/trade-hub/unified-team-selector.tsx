
"use client";

import type {
  BltiUnifiedPlayer,
} from "../../lib/blti-unified-pipeline";

import type {
  BltiUnifiedTeam,
} from "../../lib/blti-unified-snapshot";

import {
  paper,
  input,
  muted,
  heading,
  formatBlti,
} from "./unified-styles";

type Props = {
  label: string;
  teams: BltiUnifiedTeam[];
  players: BltiUnifiedPlayer[];
  teamId: string;
  excludedTeamId: string;
  selected: string[];
  disabled: boolean;
  onTeamChange: (id: string) => void;
  onSelectionChange: (ids: string[]) => void;
};

export default function UnifiedTeamSelector({
  label,
  teams,
  players,
  teamId,
  excludedTeamId,
  selected,
  disabled,
  onTeamChange,
  onSelectionChange,
}: Props) {
  const team = teams.find(
    row => row.id === teamId
  );

  const roster = players
    .filter(
      player =>
        team?.playerIds.includes(player.id)
    )
    .sort(
      (a, b) =>
        (b.grade ?? -1) -
        (a.grade ?? -1) ||
        a.name.localeCompare(b.name)
    );

  function toggle(id: string) {
    if (selected.includes(id)) {
      onSelectionChange(
        selected.filter(
          current => current !== id
        )
      );
      return;
    }

    if (selected.length < 3) {
      onSelectionChange([
        ...selected,
        id,
      ]);
    }
  }

  return (
    <section style={paper}>
      <h2 style={heading}>
        {label}
      </h2>

      <label>
        Select league team

        <select
          style={{
            ...input,
            marginTop: 8,
          }}
          value={teamId}
          disabled={disabled}
          onChange={event =>
            onTeamChange(event.target.value)
          }
        >
          <option value="">
            Select a team
          </option>

          {teams
            .filter(
              row =>
                row.id !== excludedTeamId
            )
            .map(row => (
              <option
                key={row.id}
                value={row.id}
              >
                {row.name}
              </option>
            ))}
        </select>
      </label>

      <p style={muted}>
        Select up to three players this team
        will send in the trade.
      </p>

      <strong>
        {selected.length}/3 selected
      </strong>

      <div style={{ marginTop: 12 }}>
        {roster.map(player => {
          const checked =
            selected.includes(player.id);

          const unavailable =
            player.grade === null ||
            player.confidence === "unavailable";

          return (
            <label
              key={player.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 0",
                borderBottom:
                  "1px solid #ded6c7",
                opacity:
                  unavailable ? 0.55 : 1,
                cursor:
                  unavailable
                    ? "default"
                    : "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={
                  disabled ||
                  unavailable ||
                  (
                    !checked &&
                    selected.length >= 3
                  )
                }
                onChange={() =>
                  toggle(player.id)
                }
                style={{
                  width: 18,
                  height: 18,
                  flexShrink: 0,
                }}
              />

              <div style={{ flex: 1 }}>
                <strong>
                  {player.name}
                </strong>

                <div style={muted}>
                  {player.position === "DEF"
                    ? "D/ST"
                    : player.position}
                  {" · "}
                  {player.team}

                  {player.confidence ===
                    "provisional" &&
                    " · Provisional"}
                </div>
              </div>

              <strong>
                {formatBlti(player.grade)}
              </strong>
            </label>
          );
        })}

        {team && roster.length === 0 && (
          <p style={muted}>
            No verified roster available.
          </p>
        )}
      </div>
    </section>
  );
}
