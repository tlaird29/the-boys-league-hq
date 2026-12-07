
import type {
  LifetimeManagerTrophies,
} from "../../lib/manager-trophy-case-adapter";

type Props = {
  collection: LifetimeManagerTrophies;
};

export default function ManagerLifetimeTrophyCase({
  collection,
}: Props) {

  const categories = [
    {
      title: "CHAMPIONSHIPS",
      icon: "🏆",
      result: collection.championships,
    },
    {
      title: "ANNUAL AWARDS",
      icon: "👑",
      result: collection.annual,
    },
    {
      title: "WEEKLY AWARDS",
      icon: "🐐",
      result: collection.weekly,
    },
    {
      title: "MANAGER SUPERLATIVES",
      icon: "⭐",
      result: collection.superlatives,
    },
  ];

  return (
    <div style={{ marginTop: 28 }}>

      <div className="label">
        EVERY AWARD. EVERY SEASON.
      </div>

      <h3>LIFETIME AWARD COLLECTION</h3>

      <p className="muted">
        Every verified award earned throughout
        this manager&apos;s league career.
      </p>

      <div className="manager-trophy-grid">

        {categories.map(category => (
          <div
            className="manager-trophy"
            key={category.title}
          >
            <span aria-hidden="true">
              {category.icon}
            </span>

            <strong>
              {category.result.total ?? "—"}
            </strong>

            <div>{category.title}</div>
          </div>
        ))}

      </div>

      <div
        className="manager-publication-status"
        style={{ marginTop: 20 }}
      >
        <span
          className={
            collection.complete
              ? "manager-data-dot ready"
              : "manager-data-dot"
          }
        />

        {collection.complete
          ? `${collection.total} verified lifetime awards`
          : "Lifetime award verification incomplete"}
      </div>

      {categories.map(category => (
        <section
          key={category.title}
          style={{ marginTop: 28 }}
        >
          <h3>
            {category.icon} {category.title}
          </h3>

          {!category.result.available ? (
            <p className="muted">
              Awaiting verified historical awards.
            </p>
          ) : category.result.trophies.length === 0 ? (
            <p className="muted">
              No awards earned in this category.
            </p>
          ) : (
            <div className="manager-history-timeline">

              {category.result.trophies.map(
                trophy => (
                  <article
                    className="manager-history-row"
                    key={[
                      trophy.category,
                      trophy.season,
                      trophy.week ?? "season",
                      trophy.awardId,
                    ].join("-")}
                  >
                    <div className="manager-history-year">
                      {trophy.season}
                    </div>

                    <div className="manager-history-content">
                      <strong>{trophy.title}</strong>

                      {trophy.teamName && (
                        <span className="muted">
                          {trophy.teamName}
                        </span>
                      )}
                    </div>

                    <div className="manager-history-result">
                      {trophy.week
                        ? `WEEK ${trophy.week}`
                        : "SEASON AWARD"}
                    </div>
                  </article>
                )
              )}

            </div>
          )}
        </section>
      ))}

    </div>
  );
}
