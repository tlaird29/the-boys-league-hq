import Link from "next/link";

import {
  BLTI_SANDBOX_POLICY,
  getBltiSandboxCatalog,
  evaluateBltiSandboxTrade,
} from "../../../lib/blti-trade-sandbox";

import SandboxTradeInterface
  from "./sandbox-interface";

export const dynamic = "force-dynamic";

type SearchParameters = Record<
  string,
  string | string[] | undefined
>;

function readPackage(
  value: string | string[] | undefined
): string[] {
  if (typeof value !== "string") {
    return [];
  }

  return value
    .split(",")
    .filter(Boolean);
}

export default async function SandboxPage({
  searchParams,
}: {
  searchParams: Promise<SearchParameters>;
}) {
  const params = await searchParams;

  const a = readPackage(params.a);

  const b = readPackage(params.b);

  const catalog = getBltiSandboxCatalog();

  const submitted =
    params.evaluate === "1";

  const result = submitted
    ? evaluateBltiSandboxTrade({ a, b })
    : null;

  const assessment =
    result?.assessment ?? null;

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: "24px auto",
        padding: "0 18px 40px",
        color: "#253027",
      }}
    >
      <header
        style={{
          borderTop: "5px solid #253027",
          borderBottom: "2px solid #253027",
          padding: "22px 0",
          marginBottom: 20,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: 2,
          }}
        >
          THE BOYS LEAGUE HQ
        </div>

        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(30px, 5vw, 48px)",
            margin: "10px 0",
          }}
        >
          BLTI Trade Sandbox
        </h1>

        <p>
          Experimental player selection and trade
          evaluation.
        </p>

        <Link
          href="/trade-hub"
          style={{
            color: "#253027",
            fontWeight: 800,
            textDecoration: "underline",
          }}
        >
          ← Return to Trade Hub
        </Link>
      </header>

      <section
        style={{
          background: "#fff4d8",
          border: "1px solid #b98c35",
          padding: 18,
          marginBottom: 20,
        }}
      >
        <strong>
          FICTIONAL TEST DATA ONLY
        </strong>

        <p style={{ marginBottom: 0 }}>
          These players, teams, values and identity
          confidence scores are simulated. No actual
          NFL or Yahoo player data is used. This
          sandbox cannot approve, veto or record an
          official league trade.
        </p>
      </section>

      <section
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
        }}
      >
        {[
          [
            "PLAYER CATALOG",
            String(catalog.length),
          ],
          [
            "MAXIMUM SEPARATION",
            String(BLTI_SANDBOX_POLICY.maximumGap),
          ],
          [
            "SURPLUS DISCOUNT",
            `${BLTI_SANDBOX_POLICY.surplusPlayerDiscount * 100}%`,
          ],
          [
            "PLAYERS PER SIDE",
            `1–${BLTI_SANDBOX_POLICY.maximumPlayersPerSide}`,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            style={{
              flex: "1 1 180px",
              background: "#f8f5eb",
              border: "1px solid #c9c6ba",
              padding: 16,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              {label}
            </div>

            <div
              style={{
                fontSize: 28,
                fontWeight: 900,
                marginTop: 8,
              }}
            >
              {value}
            </div>
          </div>
        ))}
      </section>

      <SandboxTradeInterface
        key={JSON.stringify([a, b, submitted])}
        players={catalog}
        initialA={a}
        initialB={b}
        maximumPlayersPerSide={
          BLTI_SANDBOX_POLICY.maximumPlayersPerSide
        }
      />

      {result && (
        <section
          id="sandbox-result"
          style={{
            border: "2px solid #253027",
            background: "#fffdf6",
            padding: 22,
            marginTop: 24,
            scrollMarginTop: 24,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 900,
              letterSpacing: 1,
            }}
          >
            FICTIONAL EVALUATION RESULT
          </div>

          {assessment ? (
            <>
              <h2
                style={{
                  fontFamily: "Georgia, serif",
                  fontSize: 30,
                }}
              >
                {assessment.withinThreshold
                  ? "Within experimental threshold"
                  : "Outside experimental threshold"}
              </h2>

              <div
                style={{
                  fontSize: 46,
                  fontWeight: 900,
                  color: assessment.withinThreshold
                    ? "#245b38"
                    : "#a22c2c",
                }}
              >
                {assessment.gap.toFixed(2)}
              </div>

              <p>
                Separation points out of a maximum
                permitted experimental gap of{" "}
                {assessment.maximumGap}.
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
                    textAlign: "right",
                  }}
                >
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left" }}>
                        Package calculation
                      </th>

                      <th>Side A</th>

                      <th>Side B</th>
                    </tr>
                  </thead>

                  <tbody>
                    {[
                      [
                        "Raw package value",
                        assessment.rawA,
                        assessment.rawB,
                      ],
                      [
                        "Surplus discount",
                        assessment.packageDiscountA,
                        assessment.packageDiscountB,
                      ],
                      [
                        "Adjusted package value",
                        assessment.adjustedA,
                        assessment.adjustedB,
                      ],
                    ].map(([label, valueA, valueB]) => (
                      <tr
                        key={String(label)}
                        style={{
                          borderTop: "1px solid #d3d0c4",
                        }}
                      >
                        <td
                          style={{
                            padding: "12px 4px",
                            textAlign: "left",
                          }}
                        >
                          {label}
                        </td>

                        <td>
                          {Number(valueA).toFixed(2)}
                        </td>

                        <td>
                          {Number(valueB).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p>
                <strong>
                  Higher-value package:{" "}
                </strong>

                {assessment.higherValueSide === "equal"
                  ? "Equal"
                  : `Side ${assessment.higherValueSide}`}
              </p>

              <p>
                <strong>
                  Good Faith review:{" "}
                </strong>

                Manual review required.
              </p>

              <p>
                <strong>
                  Valuation timestamp:{" "}
                </strong>

                {assessment.calculatedAt ?? "Unavailable"}
                {" — simulated"}
              </p>

              <p>
                <strong>
                  Identity confidence:{" "}
                </strong>

                {result.players.length > 0
                  ? `${Math.min(
                      ...result.players.map(
                        player => player.identityConfidence
                      )
                    )}% minimum (simulated)`
                  : "Unavailable"}
              </p>

              <p>
                <strong>
                  Snapshot freshness:{" "}
                </strong>

                Simulated fresh snapshot using a fixed
                test clock.
              </p>
            </>
          ) : (
            <h2>
              Evaluation unavailable
            </h2>
          )}

          <div
            style={{
              borderTop: "1px solid #c9c6ba",
              paddingTop: 14,
              marginTop: 16,
            }}
          >
            <strong>
              Assessment limitations
            </strong>

            <ul
              style={{
                lineHeight: 1.7,
                paddingLeft: 20,
              }}
            >
              {result.issues.map((issue, index) => (
                <li key={`${index}-${issue}`}>
                  {issue}
                </li>
              ))}
            </ul>
          </div>

          <p
            style={{
              fontWeight: 900,
              marginBottom: 0,
            }}
          >
            OFFICIAL RULING: NOT AVAILABLE
          </p>
        </section>
      )}
    </main>
  );
}