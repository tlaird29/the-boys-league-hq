
"use client";

import Link from "next/link";
import { useState } from "react";

import {
  ACTIVE_MANAGERS,
} from "../../lib/league-managers";

export default function ManagerDirectory() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("league");

  const query = search.trim().toLowerCase();

  const managers = ACTIVE_MANAGERS.filter(
    manager =>
      manager.name.toLowerCase().includes(query) ||
      manager.displayName.toLowerCase().includes(query)
  );

  if (sort === "az") {
    managers.sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }

  if (sort === "za") {
    managers.sort((a, b) =>
      b.name.localeCompare(a.name)
    );
  }

  return (
    <>
      <section
        className="card"
        style={{ marginTop: 24 }}
      >
        <div className="manager-directory-controls">
          <label>
            <span className="label">
              FIND A MANAGER
            </span>

            <input
              type="search"
              value={search}
              placeholder="Search managers..."
              onChange={event =>
                setSearch(event.target.value)
              }
            />
          </label>

          <label>
            <span className="label">
              SORT BY
            </span>

            <select
              value={sort}
              onChange={event =>
                setSort(event.target.value)
              }
            >
              <option value="league">
                League order
              </option>

              <option value="az">
                Name: A–Z
              </option>

              <option value="za">
                Name: Z–A
              </option>
            </select>
          </label>
        </div>

        <p
          className="muted"
          aria-live="polite"
          style={{ marginBottom: 0 }}
        >
          Showing {managers.length} of{" "}
          {ACTIVE_MANAGERS.length} managers
        </p>
      </section>

      <div className="manager-directory-grid">
        {managers.map(manager => (
          <Link
            key={manager.id}
            href={`/managers/${manager.id}`}
            className="manager-directory-card"
          >
            <div className="manager-card-top">
              <div className="manager-avatar">
                {manager.name
                  .split(" ")
                  .map(part => part[0])
                  .join("")}
              </div>

              <div>
                <div className="manager-eyebrow">
                  {manager.commissioner
                    ? "LEAGUE COMMISSIONER"
                    : "ACTIVE MANAGER"}
                </div>

                <h2>{manager.name}</h2>
              </div>
            </div>

            <div className="manager-card-footer">
              <span>CAREER PROFILE</span>
              <span aria-hidden="true">→</span>
            </div>
          </Link>
        ))}
      </div>

      {managers.length === 0 && (
        <section className="card">
          <h2>No managers found</h2>

          <p>
            Try searching by a different name.
          </p>

          <button
            className="button"
            onClick={() => setSearch("")}
          >
            Clear search
          </button>
        </section>
      )}
    </>
  );
}
