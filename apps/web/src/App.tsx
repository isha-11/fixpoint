import { FolderSearch, Scale, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CaseDetail } from "./components/CaseDetail.js";
import { ComparePanel } from "./components/ComparePanel.js";
import { SummaryPanel } from "./components/SummaryPanel.js";
import { TryItSection } from "./components/TryItSection.js";
import type { BenchCaseOutcome, BenchRunSummary, Category, SyncManifest } from "./types.js";

type ActiveView = "playback" | "compare";
type SourceFilter = "all" | "real" | "synthetic";
type SortBy = "gain" | "best" | "id";

function getCaseDelta(c: BenchCaseOutcome): number {
  return c.status === "ok" ? c.delta : -Infinity;
}

function getCaseBest(c: BenchCaseOutcome): number {
  return c.status === "ok" ? c.bestComposite : -Infinity;
}

export function App() {
  const [activeView, setActiveView] = useState<ActiveView>("playback");
  const [manifest, setManifest] = useState<SyncManifest | null>(null);
  const [manifestLoading, setManifestLoading] = useState<boolean>(true);
  const [selectedRunId, setSelectedRunId] = useState<string>("");

  const [summary, setSummary] = useState<BenchRunSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortBy>("gain");
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    setManifestLoading(true);

    fetch("./data/index.json")
      .then((res) => {
        if (!res.ok) {
          return { generatedAt: "", runs: [], comparisons: [] } satisfies SyncManifest;
        }
        return res.json() as Promise<SyncManifest>;
      })
      .then((data) => {
        if (cancelled) return;
        setManifest(data);
        const firstRun = data.runs[0];
        if (firstRun) {
          setSelectedRunId(firstRun.id);
        }
        setManifestLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setManifest({ generatedAt: "", runs: [], comparisons: [] });
        setManifestLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedRunId) {
      setSummary(null);
      return;
    }

    let cancelled = false;
    setSummaryLoading(true);
    setSummaryError(null);

    fetch(`./data/runs/${encodeURIComponent(selectedRunId)}/summary.json`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load summary.json (${res.status})`);
        }
        return res.json() as Promise<BenchRunSummary>;
      })
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setCategoryFilter("all");
        setSourceFilter("all");
        setSummaryLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSummary(null);
        setSummaryError(err instanceof Error ? err.message : String(err));
        setSummaryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRunId]);

  const categories = useMemo<Category[]>(() => {
    if (!summary) return [];
    const unique = new Set<Category>();
    for (const c of summary.cases) {
      unique.add(c.category);
    }
    return Array.from(unique).sort();
  }, [summary]);

  const filteredCases = useMemo<BenchCaseOutcome[]>(() => {
    if (!summary) return [];
    const list = summary.cases.filter((c) => {
      if (sourceFilter !== "all" && c.source !== sourceFilter) return false;
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "gain") {
        const diff = getCaseDelta(b) - getCaseDelta(a);
        if (diff !== 0) return diff;
        return getCaseBest(b) - getCaseBest(a);
      }
      if (sortBy === "best") {
        const diff = getCaseBest(b) - getCaseBest(a);
        if (diff !== 0) return diff;
        return a.caseId.localeCompare(b.caseId);
      }
      return a.caseId.localeCompare(b.caseId);
    });
    return sorted;
  }, [summary, sourceFilter, categoryFilter, sortBy]);

  useEffect(() => {
    if (filteredCases.length === 0) {
      setSelectedCaseId("");
      return;
    }
    const stillVisible = filteredCases.some((c) => c.caseId === selectedCaseId);
    if (!stillVisible) {
      const first = filteredCases[0];
      if (first) setSelectedCaseId(first.caseId);
    }
  }, [filteredCases, selectedCaseId]);

  const selectedOutcome =
    filteredCases.find((c) => c.caseId === selectedCaseId) ?? filteredCases[0] ?? null;

  const hasRuns = (manifest?.runs.length ?? 0) > 0;
  const comparisons = manifest?.comparisons ?? [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Sparkles size={17} />
            </div>
            <div>
              <h1 className="brand-title">
                Fixpoint
                <span className="brand-badge">FixpointBench Showcase</span>
              </h1>
              <p className="brand-subtitle">
                1-shot vs. generate → render → grade → repair playback
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            <nav className="view-switcher" aria-label="Showcase views">
              <button
                type="button"
                className={`view-tab${activeView === "playback" ? " active" : ""}`}
                aria-pressed={activeView === "playback"}
                onClick={() => setActiveView("playback")}
              >
                <Sparkles size={14} />
                <span>Repair Playback</span>
              </button>
              <button
                type="button"
                className={`view-tab${activeView === "compare" ? " active" : ""}`}
                aria-pressed={activeView === "compare"}
                onClick={() => setActiveView("compare")}
              >
                <Scale size={14} />
                <span>Fixed vs. Agent</span>
                {comparisons.length > 0 && (
                  <span className="view-tab-badge">{comparisons.length}</span>
                )}
              </button>
            </nav>

            {activeView === "playback" && hasRuns && manifest && (
              <div className="run-selector-group">
                <label htmlFor="run-select" className="run-selector-label">
                  Benchmark Run
                </label>
                <select
                  id="run-select"
                  className="select-input"
                  value={selectedRunId}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                >
                  {manifest.runs.map((run) => (
                    <option key={run.id} value={run.id}>
                      {run.label} ({(run.meanInitialComposite * 100).toFixed(1)}% →{" "}
                      {(run.meanBestComposite * 100).toFixed(1)}%)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        {manifestLoading ? (
          <section className="panel empty-state">
            <p>Loading benchmark runs…</p>
          </section>
        ) : activeView === "compare" ? (
          <ComparePanel comparisons={comparisons} />
        ) : !hasRuns ? (
          <section className="panel empty-state">
            <FolderSearch size={32} color="var(--text-muted)" />
            <h2>No FixpointBench runs synced yet</h2>
            <p>
              Run a FixpointBench slice and bundle its artifacts + reference screenshots into{" "}
              <code>apps/web/public/data/</code> so this static showcase can play back every repair
              iteration.
            </p>
            <pre className="empty-code">
              <code>
                pnpm bench:run --model gemini:gemini-3.5-flash-lite --limit 5 --delay-ms 4000
                --local{"\n"}
                pnpm web:sync
              </code>
            </pre>
          </section>
        ) : summaryLoading ? (
          <section className="panel empty-state">
            <p>Loading run summary…</p>
          </section>
        ) : summaryError || !summary ? (
          <section className="panel empty-state">
            <h2>Could not load benchmark summary</h2>
            <p>{summaryError ?? "Missing summary.json for the selected run."}</p>
          </section>
        ) : (
          <>
            <SummaryPanel summary={summary} />

            <section className="explorer-grid" aria-label="Case repair playback">
              <aside className="panel sidebar-panel">
                <div className="filter-stack">
                  <fieldset className="segmented" aria-label="Filter by source">
                    {(["all", "real", "synthetic"] as const).map((src) => (
                      <button
                        key={src}
                        type="button"
                        className={`segmented-btn${sourceFilter === src ? " active" : ""}`}
                        onClick={() => setSourceFilter(src)}
                      >
                        {src === "all" ? "All" : src === "real" ? "Real" : "Synthetic"}
                      </button>
                    ))}
                  </fieldset>

                  <div className="filter-row">
                    <select
                      aria-label="Filter by category"
                      className="select-compact"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="all">All categories</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Sort cases"
                      className="select-compact"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortBy)}
                    >
                      <option value="gain">Biggest Gain</option>
                      <option value="best">Best Score</option>
                      <option value="id">Case ID</option>
                    </select>
                  </div>
                </div>

                <div className="case-list" role="listbox" aria-label="Benchmark cases">
                  {filteredCases.length === 0 ? (
                    <p className="panel-subtitle" style={{ padding: "12px 4px" }}>
                      No cases match the current filters.
                    </p>
                  ) : (
                    filteredCases.map((c) => {
                      const isActive = selectedOutcome?.caseId === c.caseId;
                      return (
                        <button
                          key={c.caseId}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          className={`case-item${isActive ? " active" : ""}`}
                          onClick={() => setSelectedCaseId(c.caseId)}
                        >
                          <div className="case-item-top">
                            <span className="case-id">{c.caseId}</span>
                            {c.status === "ok" ? (
                              <span
                                className={
                                  c.delta > 0.0005
                                    ? "pill pill-emerald"
                                    : c.delta < -0.0005
                                      ? "pill pill-rose"
                                      : "pill pill-muted"
                                }
                              >
                                {c.delta >= 0 ? "+" : ""}
                                {c.delta.toFixed(3)}
                              </span>
                            ) : (
                              <span className="pill pill-rose">error</span>
                            )}
                          </div>
                          <div className="case-item-bottom">
                            <span>
                              {c.category} · {c.source}
                            </span>
                            {c.status === "ok" && (
                              <span className="case-score-pair">
                                {c.initialComposite.toFixed(2)} → {c.bestComposite.toFixed(2)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </aside>

              <div>
                {selectedOutcome ? (
                  <CaseDetail runId={selectedRunId} outcome={selectedOutcome} />
                ) : (
                  <div className="panel empty-state">
                    <p>Select a case on the left to inspect its repair playback.</p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        <TryItSection />
      </main>
    </div>
  );
}
