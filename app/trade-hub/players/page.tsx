import {
  readBltiPlayerCatalog,
} from "../../../lib/blti-player-catalog-reader";

import PlayerSelector from "./player-selector";

export const dynamic = "force-dynamic";

export default async function PlayerCatalogPage() {
  const catalog =
    await readBltiPlayerCatalog();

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
          NFL PLAYER DATABASE
        </h1>

        <p>BOYS LEAGUE TRADE INDEX</p>

        <p>
          10-Team Redraft · Full PPR ·
          6-Point Passing TDs
        </p>

        <a href="/trade-hub">
          RETURN TO TEAM TRADE HUB
        </a>
      </header>

      {catalog.status !== "ready" ? (
        <section
          style={{
            background: "#f8f5eb",
            border: "1px solid #c9c6ba",
            padding: 20,
          }}
        >
          <h2>
            PLAYER DATABASE NOT READY
          </h2>

          <p>{catalog.reason}</p>

          <p>
            The automatic player refresh
            must complete before selection
            becomes available.
          </p>

          {catalog.retrievedAt && (
            <p>
              Last retrieval:{" "}
              {catalog.retrievedAt}
            </p>
          )}
        </section>
      ) : (
        <>
          <section
            style={{
              background: "#f8f5eb",
              border: "1px solid #c9c6ba",
              padding: 16,
              marginBottom: 20,
            }}
          >
            <strong>
              {catalog.playerCount
                .toLocaleString()}
              {" NFL PLAYER RECORDS"}
            </strong>

            <p>
              Source: Sleeper NFL Player Database
            </p>

            <p>
              Retrieved: {catalog.retrievedAt}
            </p>

            <p>
              Evaluate hypothetical trades
              using experimental BLTI grades.
              Yahoo connection is not required.
            </p>

            <p>
              This database is separate from
              league-owned rosters. Official
              approvals and vetoes remain
              disabled.
            </p>
          </section>

          <PlayerSelector
            players={catalog.players.map(
              player => ({
                id: player.id,
                name: player.name,
                position: player.position,
                team: player.team,
                active: player.active,
                injuryStatus:
                  player.injuryStatus,
              })
            )}
          />
        </>
      )}
    </main>
  );
}