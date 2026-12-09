
import type {
  CSSProperties,
} from "react";

export const paper: CSSProperties = {
  background: "#fffdf6",
  border: "1px solid #c9bea9",
  padding: 18,
  marginBottom: 18,
};

export const action: CSSProperties = {
  background: "#243026",
  color: "#fffdf6",
  border: 0,
  padding: "11px 15px",
  fontWeight: 800,
  cursor: "pointer",
};

export const input: CSSProperties = {
  background: "#fff",
  border: "1px solid #aaa08e",
  padding: 10,
  width: "100%",
  color: "#243026",
};

export const columns: CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit,minmax(min(100%,270px),1fr))",
  gap: 18,
};

export const muted: CSSProperties = {
  color: "#706b60",
  fontSize: 13,
  lineHeight: 1.6,
};

export const heading: CSSProperties = {
  fontFamily: "Georgia, serif",
  color: "#243026",
  marginTop: 0,
};

export const tableCell: CSSProperties = {
  padding: "10px 8px",
  borderBottom: "1px solid #ded6c7",
  textAlign: "left",
  fontSize: 13,
};

export function formatBlti(
  value: number | null | undefined
) {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  )
    ? value.toFixed(1)
    : "Unavailable";
}

export function signedBlti(
  value: number | null | undefined
) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return "Unavailable";
  }

  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}
