
"use client";

import Link from "next/link";

import {
  useEffect,
  useState,
} from "react";

type Section = {
  id: string;
  title: string;
  body: string;
};

type Version = {
  at: string;
  reason: string;
  sections: Section[];
};

type Draft = {
  status: string;
  sections: Section[];
  history: Version[];
} | null;

type Authorization = {
  manualEditingEnabled: boolean;
  regenerationEnabled: boolean;
  deliveryEnabled: boolean;
  publicationEnabled: boolean;
  commissionerApprovalRequired: boolean;
  message?: string;
};

const currentYear =
  new Date().getFullYear();

const initialAuthorization: Authorization = {
  manualEditingEnabled: true,
  regenerationEnabled: false,
  deliveryEnabled: false,
  publicationEnabled: false,
  commissionerApprovalRequired: true,
};

export default function NewsletterEditor() {

  const [year, setYear] =
    useState(currentYear);

  const [week, setWeek] =
    useState(1);

  const [initialized, setInitialized] =
    useState(false);

  const [sections, setSections] =
    useState<Section[]>([]);

  const [history, setHistory] =
    useState<Version[]>([]);

  const [status, setStatus] =
    useState("draft");

  const [revision, setRevision] =
    useState("");

  const [authorization, setAuthorization] =
    useState(initialAuthorization);

  const [selected, setSelected] =
    useState("intro");

  const [instructions, setInstructions] =
    useState("");

  const [tone, setTone] =
    useState("classic");

  const [dirty, setDirty] =
    useState(false);

  const [busy, setBusy] =
    useState(true);

  const [loaded, setLoaded] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const [conflict, setConflict] =
    useState(false);

  const [reload, setReload] =
    useState(0);

  const [preview, setPreview] =
    useState(false);

  const base =
    `/api/commissioner/newsletters?year=${year}&week=${week}`;

  useEffect(() => {

    const params =
      new URLSearchParams(
        window.location.search
      );

    const requestedYear =
      Number(params.get("year"));

    const requestedWeek =
      Number(params.get("week"));

    if (
      Number.isInteger(requestedYear) &&
      requestedYear >= 2020 &&
      requestedYear <= currentYear
    ) {
      setYear(requestedYear);
    }

    if (
      Number.isInteger(requestedWeek) &&
      requestedWeek >= 1 &&
      requestedWeek <= 20
    ) {
      setWeek(requestedWeek);
    }

    setInitialized(true);

  }, []);

  useEffect(() => {

    if (!initialized) return;

    let live = true;

    const controller =
      new AbortController();

    setBusy(true);
    setLoaded(false);
    setError("");
    setMessage("");
    setConflict(false);
    setRevision("");
    setSections([]);
    setHistory([]);
    setDirty(false);
    setInstructions("");
    setSelected("intro");

    window.history.replaceState(
      window.history.state,
      "",
      `/commissioner/newsletters?year=${year}&week=${week}`
    );

    fetch(
      `/api/commissioner/newsletters?year=${year}&week=${week}`,
      {
        cache: "no-store",
        signal: controller.signal,
      }
    )
      .then(async response => {

        const data =
          await response.json();

        if (!response.ok) {

          throw Error(
            data.error ||
            "Could not load newsletter."
          );
        }

        if (!live) return;

        const draft =
          data.draft as Draft;

        setSections(
          draft?.sections ||
          data.defaults
        );

        setHistory(
          draft?.history || []
        );

        setStatus(
          draft?.status || "draft"
        );

        setRevision(
          data.revision || ""
        );

        setAuthorization(
          data.authorization ||
          initialAuthorization
        );

        setDirty(false);
        setLoaded(true);
      })
      .catch(error => {

        if (live) {

          setError(
            error.message
          );
        }
      })
      .finally(() => {

        if (live) {
          setBusy(false);
        }
      });

    return () => {

      live = false;
      controller.abort();
    };

  }, [
    year,
    week,
    reload,
    initialized,
  ]);

  useEffect(() => {

    if (!dirty) return;

    function preventLoss(
      event: BeforeUnloadEvent
    ) {

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      preventLoss
    );

    return () => {

      window.removeEventListener(
        "beforeunload",
        preventLoss
      );
    };

  }, [dirty]);

  function canLeave() {

    return (
      !dirty ||
      window.confirm(
        "You have unsaved edits. " +
        "Discard them and continue?"
      )
    );
  }

  async function run(
    action:
      "save" |
      "regenerate" |
      "approve" |
      "restore",

    index?: number
  ) {

    if (
      busy ||
      !loaded ||
      !revision ||
      conflict
    ) {
      return;
    }

    if (
      action === "restore" &&
      dirty &&
      !canLeave()
    ) {
      return;
    }

    if (
      action === "regenerate" &&
      !authorization.regenerationEnabled
    ) {
      return;
    }

    if (
      action === "approve" &&
      !authorization.publicationEnabled
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const response =
        await fetch(base, {

          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({

            action,

            sections,

            sectionId: selected,

            instructions,

            tone,

            index,

            expectedRevision:
              revision,
          }),
        });

      const data =
        await response.json();

      if (data.authorization) {

        setAuthorization(
          data.authorization
        );
      }

      if (!response.ok) {

        if (data.conflict) {
          setConflict(true);
        }

        throw Error(
          data.error ||
          "Request failed."
        );
      }

      if (data.sections) {
        setSections(data.sections);
      }

      if (data.history) {
        setHistory(data.history);
      }

      if (data.revision) {
        setRevision(data.revision);
      }

      if (data.published === true) {
        setStatus("published");
      }

      setDirty(false);

      setMessage(
        data.message ||
        "Newsletter updated successfully."
      );

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Unknown error."
      );

    } finally {

      setBusy(false);
    }
  }

  const locked =
    status === "approved" ||
    status === "published";

  const editable =
    loaded &&
    !locked &&
    !busy &&
    !conflict &&
    authorization.manualEditingEnabled;

  const completed =
    sections.filter(
      section =>
        section.body.trim().length > 0
    ).length;

  const wordCount =
    sections
      .map(section => section.body)
      .join(" ")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .length;

  return (

    <main className="shell">

      <div className="kicker">
        THE BOYS • COMMISSIONER HQ
      </div>

      <h1>NEWSLETTER EDITOR</h1>

      <p className="muted">
        Edit and review the weekly newspaper.
        Saved editions retain their revision history.
        Official AI regeneration, delivery and
        publication require verified data and
        authorization.
      </p>

      <section
        className="card"
        style={{marginTop:20}}
      >

        <div className="label">
          CHOOSE EDITION
        </div>

        <div style={{
          display:"flex",
          gap:12,
          flexWrap:"wrap",
          marginTop:12,
        }}>

          <label>
            Season{" "}

            <select
              value={year}
              disabled={busy}
              onChange={event => {

                if (canLeave()) {
                  setYear(
                    Number(event.target.value)
                  );
                }
              }}
            >

              {Array.from(
                {
                  length:
                    currentYear - 2019,
                },

                (_, i) =>
                  currentYear - i

              ).map(y => (

                <option key={y}>
                  {y}
                </option>
              ))}

            </select>
          </label>

          <label>
            Week{" "}

            <select
              value={week}
              disabled={busy}
              onChange={event => {

                if (canLeave()) {

                  setWeek(
                    Number(event.target.value)
                  );
                }
              }}
            >

              {Array.from(
                {length:20},
                (_, i) => i + 1

              ).map(w => (

                <option key={w}>
                  {w}
                </option>
              ))}

            </select>
          </label>

          <strong>

            {busy
              ? "LOADING / WORKING"
              : status === "published"
                ? "PUBLISHED • LIVE"
                : status === "approved"
                  ? "APPROVED"
                  : "DRAFT"}

          </strong>

        </div>

      </section>

      <section
        className="card"
        style={{marginTop:16}}
      >

        <div className="label">
          EDITION STATUS
        </div>

        <div style={{
          display:"grid",
          gridTemplateColumns:
            "repeat(auto-fit,minmax(140px,1fr))",
          gap:16,
          marginTop:16,
        }}>

          <div>

            <div className="muted">
              Article words
            </div>

            <h2>{wordCount}</h2>

          </div>

          <div>

            <div className="muted">
              Sections populated
            </div>

            <h2>
              {completed}/8
            </h2>

          </div>

          <div>

            <div className="muted">
              Saved revisions
            </div>

            <h2>
              {history.length}
            </h2>

          </div>

          <div>

            <div className="muted">
              Draft status
            </div>

            <strong>

              {!loaded
                ? "Not loaded"
                : conflict
                  ? "Revision conflict"
                  : dirty
                    ? "Unsaved changes"
                    : revision === "new"
                      ? "New edition"
                      : "Saved"}

            </strong>

          </div>

        </div>

        <progress
          value={completed}
          max={8}
          aria-label="Article section completion"
          style={{
            width:"100%",
            marginTop:12,
          }}
        />

        <p className="muted"
          style={{fontSize:12}}
        >

          Revision:{" "}

          {revision === "new"
            ? "Not yet saved"
            : revision.slice(0,12) ||
              "Unavailable"}

          {" • "}

          Section completion does not
          establish factual verification.

        </p>

      </section>

      {error && (

        <p
          role="alert"
          style={{
            color:"#a22",
            fontWeight:700,
          }}
        >
          {error}
        </p>
      )}

      {message && (

        <p
          role="status"
          style={{
            color:"#157a5d",
            fontWeight:700,
          }}
        >
          {message}
        </p>
      )}

      {(!loaded || conflict) && !busy && (

        <section className="card">

          <p className="muted">

            {conflict
              ? "Another session changed this edition. Your local text is preserved below. Copy any unsaved edits before reloading."
              : "The edition could not be loaded."}

          </p>

          <button
            className="button"
            onClick={() => {

              if (canLeave()) {

                setReload(
                  previous => previous + 1
                );
              }
            }}
          >
            RELOAD LATEST DRAFT
          </button>

        </section>
      )}

      <div className="grid">

        <section className="card span8">

          <div className="label">
            THE WEDNESDAY REPORT
          </div>

          <h2 style={{
            margin:"10px 0 16px",
          }}>
            WEEK {week} — {year}
          </h2>

          <div style={{
            display:"flex",
            gap:10,
            flexWrap:"wrap",
            marginBottom:16,
          }}>

            <button
              className="button"
              aria-pressed={!preview}
              onClick={() =>
                setPreview(false)
              }
            >
              EDIT ARTICLE
            </button>

            <button
              className="button"
              aria-pressed={preview}
              onClick={() =>
                setPreview(true)
              }
            >
              ARTICLE PREVIEW
            </button>

          </div>

          {preview ? (

            <article style={{
              fontFamily:"Georgia,serif",
              fontSize:17,
              lineHeight:1.8,
            }}>

              <div className="kicker">
                THE BOYS LEAGUE HQ • WEEKLY EDITION
              </div>

              <p className="muted"
                style={{fontSize:12}}
              >
                Private commissioner preview
                — not published.
              </p>

              <h2>

                {sections[0]?.title ||
                  `Week ${week}`}

              </h2>

              {sections.map(section => (

                <div
                  key={section.id}
                  style={{
                    whiteSpace:"pre-wrap",
                    marginBottom:18,
                  }}
                >
                  {section.body}
                </div>

              ))}

            </article>

          ) : (

            sections.map((section, i) => (

              <div
                key={section.id}
                style={{
                  borderTop:
                    "1px solid #d9e2db",
                  padding:"15px 0",
                }}
              >

                <label style={{
                  display:"block",
                  fontWeight:800,
                  marginBottom:6,
                }}>

                  SECTION {i+1}:{" "}

                  {section.title ||
                    section.id}

                </label>

                <input
                  aria-label={
                    `Title for ${section.id}`
                  }
                  disabled={!editable}
                  value={section.title}
                  maxLength={120}
                  onChange={event => {

                    setDirty(true);

                    setSections(previous =>
                      previous.map(item =>
                        item.id === section.id
                          ? {
                              ...item,
                              title:
                                event.target.value,
                            }
                          : item
                      )
                    );
                  }}
                  style={{
                    width:"100%",
                    padding:10,
                    marginBottom:8,
                  }}
                />

                <textarea
                  aria-label={
                    `Article for ${section.id}`
                  }
                  disabled={!editable}
                  value={section.body}
                  maxLength={12000}
                  onChange={event => {

                    setDirty(true);

                    setSections(previous =>
                      previous.map(item =>
                        item.id === section.id
                          ? {
                              ...item,
                              body:
                                event.target.value,
                            }
                          : item
                      )
                    );
                  }}
                  rows={Math.max(
                    4,
                    Math.min(
                      12,
                      Math.ceil(
                        section.body.length / 100
                      )
                    )
                  )}
                  placeholder="Enter verified matchup details or paste the current draft here…"
                  style={{
                    width:"100%",
                    padding:12,
                    fontFamily:"Georgia,serif",
                    fontSize:16,
                    lineHeight:1.6,
                  }}
                />

              </div>

            ))
          )}

          {dirty && (

            <p style={{color:"#a25a00"}}>
              Unsaved edits — save before
              publishing or regenerating.
            </p>
          )}

          <button
            className="button"
            disabled={!editable}
            onClick={() => run("save")}
          >
            {busy
              ? "WORKING…"
              : "SAVE DRAFT"}
          </button>

        </section>

        <aside className="card span4">

          <div className="label">
            COMMISSIONER&apos;S WRITERS ROOM
          </div>

          <h2 style={{margin:"12px 0"}}>
            EDIT &amp; REGENERATE
          </h2>

          <p className="muted">

            {authorization.regenerationEnabled
              ? "Save manual edits before regenerating. Only the chosen section changes."
              : "Official regeneration is awaiting verified data and authorization. Manual editing remains available."}

          </p>

          <label style={{
            display:"block",
            margin:"16px 0 8px",
          }}>
            Rewrite section
          </label>

          <select
            disabled={!editable}
            value={selected}
            onChange={event =>
              setSelected(event.target.value)
            }
            style={{
              width:"100%",
              padding:12,
            }}
          >

            {sections.map(section => (

              <option
                key={section.id}
                value={section.id}
              >
                {section.title ||
                  section.id}
              </option>

            ))}

          </select>

          <label style={{
            display:"block",
            margin:"16px 0 8px",
          }}>
            Your storyline comments
          </label>

          <textarea
            disabled={!editable}
            value={instructions}
            onChange={event =>
              setInstructions(
                event.target.value
              )
            }
            maxLength={3000}
            rows={8}
            placeholder="Describe the storyline or tone you want changed. Keep verified scores and outcomes unchanged."
            style={{
              width:"100%",
              padding:12,
            }}
          />

          <label style={{
            display:"block",
            margin:"16px 0 8px",
          }}>
            Writing style
          </label>

          <select
            disabled={!editable}
            value={tone}
            onChange={event =>
              setTone(event.target.value)
            }
            style={{
              width:"100%",
              padding:12,
            }}
          >

            <option value="classic">
              Classic chaotic sports-radio
            </option>

            <option value="savage">
              More savage roasts
            </option>

            <option value="analytical">
              More stats and analysis
            </option>

          </select>

          <button
            className="button"
            style={{
              marginTop:16,
              width:"100%",
            }}
            disabled={
              !editable ||
              dirty ||
              !authorization.regenerationEnabled ||
              instructions.trim().length < 5
            }
            onClick={() =>
              run("regenerate")
            }
          >

            {authorization.regenerationEnabled
              ? "🔄 REGENERATE SELECTED SECTION"
              : "REGENERATION LOCKED"}

          </button>

          <p className="muted"
            style={{fontSize:12}}
          >
            Storyline comments do not replace
            verified factual evidence.
          </p>

          <div style={{
            borderTop:"1px solid #ddd",
            paddingTop:18,
            marginTop:18,
          }}>

            <div className="label">
              REVISION HISTORY
            </div>

            {history.length === 0 ? (

              <p className="muted">
                No saved revisions yet.
              </p>

            ) : (

              history.map((version, i) => (

                <div
                  key={`${version.at}-${i}`}
                  style={{
                    padding:"10px 0",
                    borderBottom:"1px solid #ddd",
                  }}
                >

                  <strong>
                    Version {i+1}
                  </strong>

                  <p
                    className="muted"
                    style={{fontSize:12}}
                  >

                    {new Date(
                      version.at
                    ).toLocaleString()}

                    {" — "}

                    {version.reason}

                  </p>

                  <button
                    disabled={!editable}
                    onClick={() =>
                      run("restore", i)
                    }
                  >
                    Restore this version
                  </button>

                </div>

              ))
            )}

          </div>

          <div style={{
            borderTop:"1px solid #ddd",
            paddingTop:18,
            marginTop:18,
          }}>

            <div className="label">
              FINAL REVIEW
            </div>

            <p className="muted">

              {authorization.publicationEnabled
                ? "Review the complete saved edition before approving publication."
                : "Official publication remains locked until data authorization and integration checks are complete."}

            </p>

            <p className="muted">

              Wednesday email delivery:{" "}

              {authorization.deliveryEnabled
                ? "Enabled"
                : "Awaiting activation"}

            </p>

            <button
              className="button"
              disabled={
                !editable ||
                dirty ||
                completed !== 8 ||
                revision === "new" ||
                !authorization.publicationEnabled
              }
              onClick={() => {

                if (
                  window.confirm(
                    "Publish this saved newsletter live? This locks the edition."
                  )
                ) {

                  void run("approve");
                }
              }}
            >

              {authorization.publicationEnabled
                ? "✓ APPROVE & PUBLISH"
                : "PUBLICATION LOCKED"}

            </button>

          </div>

        </aside>

      </div>

      <div style={{
        display:"flex",
        gap:12,
        flexWrap:"wrap",
      }}>

        <Link
          href="/commissioner"
          className="button"
          onClick={event => {

            if (!canLeave()) {
              event.preventDefault();
            }
          }}
        >
          ← COMMISSIONER HQ
        </Link>

        <Link
          href="/newsletters"
          className="button"
          onClick={event => {

            if (!canLeave()) {
              event.preventDefault();
            }
          }}
        >
          PREVIOUS EDITIONS
        </Link>

        <Link
          href="/"
          className="button"
          onClick={event => {

            if (!canLeave()) {
              event.preventDefault();
            }
          }}
        >
          LIVE HOMEPAGE
        </Link>

      </div>

    </main>
  );
}
