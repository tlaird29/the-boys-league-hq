
import Link from "next/link";

import {
  commissioner,
} from "../../../../lib/server-auth";

import {
  CONFIRMED_MANAGERS,
  confirmedManagerHistory,
} from "../../../../lib/confirmed-manager-history";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title:
    "Confirmed Manager History | The Boys League HQ",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function
ConfirmedManagerHistoryPage() {

  const user = await commissioner();

  if (!user) {
    return (
      <main className="shell">
        <h1>
          COMMISSIONER SIGN IN REQUIRED
        </h1>

        <Link
          href="/login"
          className="button"
          prefetch={false}
        >
          COMMISSIONER SIGN IN
        </Link>
      </main>
    );
  }

  const history =
    confirmedManagerHistory();

  return (
    <main className="shell">

      <div className="kicker">
        THE BOYS • COMMISSIONER ANALYTICS
      </div>

      <h1>CONFIRMED MANAGER HISTORY</h1>

      <p className="muted">
        Commissioner-confirmed membership
        from 2020 through 2026.
      </p>

      <section
        className="card"
        style={{
          marginTop: 20,
          padding: 20,
        }}
      >

        <div className="label">
          MEMBERSHIP CONFIRMED
        </div>

        <h2>LEAGUE HISTORY</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit,minmax(130px,1fr))",
            gap: 16,
          }}
        >

          {[
            [
              "Unique managers",
              history.uniqueManagers,
            ],
            [
              "Current managers",
              history.activeManagers,
            ],
            [
              "Former managers",
              history.formerManagers,
            ],
            [
              "Season memberships",
              history.totalMemberships,
            ],
            [
              "Founding active managers",
              history.foundingActiveManagers,
            ],
          ].map(([label, value]) => (
            <article
              key={label}
              style={{
                padding: 16,
                border:
                  "1px solid #d9e2dd",
                borderRadius: 8,
              }}
            >
              <div className="label">
                {label}
              </div>

              <strong
                style={{
                  display: "block",
                  fontSize: 28,
                  marginTop: 8,
                }}
              >
                {value}
              </strong>
            </article>
          ))}

        </div>

        <p className="muted">
          Membership history is confirmed.
          Individual Yahoo team ownership
          and account GUIDs still require
          source reconciliation.
        </p>

      </section>

      <section
        className="card"
        style={{
          marginTop: 20,
          padding: 20,
        }}
      >

        <h2>MANAGER DIRECTORY</h2>

        <div
          style={{
            overflowX: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
              fontSize: 13,
            }}
          >

            <thead>
              <tr>
                {[
                  "Manager",
                  "First",
                  "Latest",
                  "Seasons",
                  "Status",
                  "Yahoo alias",
                ].map(label => (
                  <th
                    key={label}
                    style={{
                      padding: 12,
                      borderBottom:
                        "1px solid #d9e2dd",
                    }}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>

              {CONFIRMED_MANAGERS.map(
                manager => (

                  <tr key={manager.name}>

                    {[
                      manager.name,
                      manager.firstSeason,
                      manager.latestConfirmedSeason,
                      manager.latestConfirmedSeason -
                        manager.firstSeason + 1,
                      manager.active
                        ? "Current"
                        : "Former",
                      manager.name ===
                        "John Villareal"
                        ? "--hidden-- (2020 only)"
                        : manager.aliases.join(", "),
                    ].map((value, index) => (

                      <td
                        key={index}
                        style={{
                          padding: 12,
                          borderBottom:
                            "1px solid #d9e2dd",
                          fontWeight:
                            index === 0
                              ? 700
                              : 400,
                        }}
                      >
                        {value}
                      </td>

                    ))}

                  </tr>

                )
              )}

            </tbody>

          </table>
        </div>

      </section>

      <section
        className="card"
        style={{
          marginTop: 20,
          padding: 20,
        }}
      >

        <h2>SEASON MEMBERSHIP</h2>

        {[...history.seasons]
          .reverse()
          .map(season => (

            <details
              key={season.season}
              style={{
                marginTop: 12,
                padding: 16,
                border:
                  "1px solid #d9e2dd",
                borderRadius: 8,
              }}
            >

              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                {season.season}
                {" • "}
                {season.managers.length}
                {" confirmed managers"}
              </summary>

              <div
                style={{
                  marginTop: 16,
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit,minmax(180px,1fr))",
                  gap: 12,
                }}
              >

                {season.managers.map(
                  manager => (

                    <div key={manager.name}>
                      <strong>
                        {manager.name}
                      </strong>

                      <div className="muted">
                        {manager.active
                          ? "Current manager"
                          : "Former manager"}
                      </div>
                    </div>

                  )
                )}

              </div>

            </details>

          ))}

      </section>

      <section
        className="card"
        style={{
          marginTop: 20,
          padding: 20,
        }}
      >

        <h2>HISTORICAL RECORD RULES</h2>

        <p>
          Career rankings include current
          managers only.
        </p>

        <p>
          Games against former managers
          remain eligible for current-manager
          career records.
        </p>

        <p>
          Regular-season and championship
          playoff games count. Consolation
          games do not.
        </p>

        <p>
          Lifetime trophy collections belong
          exclusively to individual manager
          profiles.
        </p>

        <p className="muted">
          Historical statistics, championship
          totals and trophy collections remain
          unavailable until authorized source
          coverage is verified.
        </p>

      </section>

      <nav
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          margin: "24px 0",
        }}
      >

        <Link
          href="/commissioner"
          className="button"
          prefetch={false}
        >
          COMMISSIONER HQ
        </Link>

        <Link
          href="/commissioner/manager-identities"
          className="button"
          prefetch={false}
        >
          IDENTITY TESTING
        </Link>

        <Link
          href="/managers"
          className="button"
          prefetch={false}
        >
          MANAGER PROFILES
        </Link>

      </nav>

    </main>
  );
}
