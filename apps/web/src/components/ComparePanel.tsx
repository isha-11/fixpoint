import { Bot, Clock, GitCompareArrows, Layers, Scale, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import type { CaseWinner, CompareSummary, CompareVerdict, SyncComparisonEntry } from "../types.js";

interface ComparePanelProps {
  comparisons: SyncComparisonEntry[];
}

function formatPct(score: number): string {
  return `${(score * 100).toFixed(1)}%`;
}

function formatPts(delta: number): string {
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${(delta * 100).toFixed(1)} pts`;
}

function formatSigned(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(3)}`;
}

function formatTokens(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`;
  return String(count);
}

function formatDuration(ms: number): string {
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${mins}m ${rem}s`;
}

function verdictLabel(verdict: CompareVerdict): string {
  if (verdict === "fixed_wins") return "FIXED WINS";
  if (verdict === "agent_wins") return "AGENT WINS";
  return "TIE";
}

function verdictTakeaway(summary: CompareSummary): string {
  const marginPts = Math.abs(summary.agentMinusFixed * 100).toFixed(1);
  const budgetStr = `${summary.meta.budget}-call`;
  if (summary.verdict === "fixed_wins") {
    return `Fixed repair workflow beat the autonomous agent by +${marginPts} pts on the same ${budgetStr} LLM budget.`;
  }
  if (summary.verdict === "agent_wins") {
    return `Autonomous agent beat the fixed repair workflow by +${marginPts} pts on the same ${budgetStr} LLM budget.`;
  }
  return `Fixed workflow and autonomous agent finished within ${marginPts} pts on the same ${budgetStr} LLM budget.`;
}

function verdictBannerClass(verdict: CompareVerdict): string {
  if (verdict === "fixed_wins") return "verdict-banner verdict-fixed";
  if (verdict === "agent_wins") return "verdict-banner verdict-agent";
  return "verdict-banner verdict-tie";
}

function verdictPillClass(verdict: CompareVerdict): string {
  if (verdict === "fixed_wins") return "pill pill-emerald";
  if (verdict === "agent_wins") return "pill pill-sky";
  return "pill pill-amber";
}

function winnerPillClass(winner: CaseWinner): string {
  if (winner === "fixed") return "pill pill-emerald";
  if (winner === "agent") return "pill pill-sky";
  return "pill pill-muted";
}

export function ComparePanel({ comparisons }: ComparePanelProps) {
  const [selectedId, setSelectedId] = useState<string>(() => comparisons[0]?.id ?? "");
  const [summary, setSummary] = useState<CompareSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (comparisons.length === 0) {
      setSelectedId("");
      return;
    }
    const stillExists = comparisons.some((c) => c.id === selectedId);
    if (!stillExists) {
      const first = comparisons[0];
      if (first) setSelectedId(first.id);
    }
  }, [comparisons, selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setSummary(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`./data/comparisons/${encodeURIComponent(selectedId)}/comparison.json`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load comparison.json (${res.status})`);
        }
        return res.json() as Promise<CompareSummary>;
      })
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSummary(null);
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  if (comparisons.length === 0) {
    return (
      <section className="panel empty-state" aria-label="No A/B comparisons synced">
        <GitCompareArrows size={32} color="var(--text-muted)" />
        <h2>No Fixed vs. Agent A/B comparisons synced yet</h2>
        <p>
          Run <code>pnpm bench:compare</code> to pit Fixpoint&apos;s fixed{" "}
          <code>generate → render → grade → repair</code> workflow against the autonomous
          tool-calling agent on the exact same LLM call budget, then sync the results.
        </p>
        <pre className="empty-code">
          <code>
            pnpm bench:compare --model gemini:gemini-2.5-flash --limit 5 --budget 3 --delay-ms 4000
            --local{"\n"}
            pnpm web:sync
          </code>
        </pre>
      </section>
    );
  }

  return (
    <div className="compare-stack">
      <section className="panel" aria-label="Fixed vs. Agent A/B comparison">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Scale size={16} />
              Fixed Workflow vs. Autonomous Agent
            </h2>
            <p className="panel-subtitle">
              Apples-to-apples A/B experiment on the exact same LLM call budget
            </p>
          </div>

          {comparisons.length > 1 && (
            <div className="run-selector-group">
              <label htmlFor="comparison-select" className="run-selector-label">
                Comparison Run
              </label>
              <select
                id="comparison-select"
                className="select-input"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {comparisons.map((comp) => (
                  <option key={comp.id} value={comp.id}>
                    {comp.label} · {verdictLabel(comp.verdict)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <div className="empty-state" style={{ padding: "32px 16px" }}>
            <p>Loading A/B comparison results…</p>
          </div>
        ) : error || !summary ? (
          <div className="empty-state" style={{ padding: "32px 16px" }}>
            <h2>Could not load comparison.json</h2>
            <p>{error ?? "Missing comparison data for the selected run."}</p>
          </div>
        ) : (
          <>
            <div className={verdictBannerClass(summary.verdict)}>
              <div className="verdict-banner-top">
                <span className={verdictPillClass(summary.verdict)}>
                  <Trophy size={12} />
                  {verdictLabel(summary.verdict)}
                </span>
                <div className="verdict-meta">
                  <span>
                    Model <code>{summary.meta.model}</code>
                  </span>
                  <span>·</span>
                  <span>
                    Shared budget <strong>{summary.meta.budget} LLM calls</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Dataset <code>{summary.meta.datasetVersion}</code> ({summary.meta.split})
                  </span>
                  <span>·</span>
                  <span>
                    Render <code>{summary.meta.renderMode}</code>
                  </span>
                </div>
              </div>
              <p className="verdict-takeaway">{verdictTakeaway(summary)}</p>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">
                  <span>Fixed Mean Composite</span>
                  <Layers size={15} />
                </div>
                <div className="kpi-value-row">
                  <span className="kpi-value">{formatPct(summary.fixedMeanComposite)}</span>
                </div>
                <div className="kpi-meta">
                  Composite {summary.fixedMeanComposite.toFixed(3)} across {summary.casesCompared}/
                  {summary.casesTotal} cases
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-label">
                  <span>Agent Mean Composite</span>
                  <Bot size={15} />
                </div>
                <div className="kpi-value-row">
                  <span className="kpi-value">{formatPct(summary.agentMeanComposite)}</span>
                  <span
                    className={
                      summary.agentMinusFixed >= 0.01
                        ? "pill pill-sky"
                        : summary.agentMinusFixed <= -0.01
                          ? "pill pill-rose"
                          : "pill pill-muted"
                    }
                  >
                    {formatPts(summary.agentMinusFixed)}
                  </span>
                </div>
                <div className="kpi-meta">
                  Composite {summary.agentMeanComposite.toFixed(3)} (agent − fixed{" "}
                  {formatSigned(summary.agentMinusFixed)})
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-label">
                  <span>Head-to-Head Record</span>
                  <Trophy size={15} />
                </div>
                <div className="kpi-value-row">
                  <span className="kpi-value">
                    {summary.fixedWins} / {summary.agentWins} / {summary.ties}
                  </span>
                </div>
                <div className="kpi-meta">
                  Fixed {summary.fixedWins} · Agent {summary.agentWins} · Tie {summary.ties}
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-label">
                  <span>Tokens &amp; Latency</span>
                  <Clock size={15} />
                </div>
                <div className="kpi-value-sm">
                  Fixed: {formatTokens(summary.fixedTotalTokens)} ·{" "}
                  {formatDuration(summary.fixedTotalDurationMs)}
                </div>
                <div className="kpi-meta">
                  Agent: {formatTokens(summary.agentTotalTokens)} ·{" "}
                  {formatDuration(summary.agentTotalDurationMs)}
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {summary && !loading && !error && (
        <section className="panel" aria-label="Per-case A/B breakdown">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Per-Case Side-by-Side Results</h3>
              <p className="panel-subtitle">
                Diff is <code>agent − fixed</code>; cases within ±0.005 count as ties.
              </p>
            </div>
            <span className="pill">{summary.cases.length} cases</span>
          </div>

          <div className="compare-table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Case ID</th>
                  <th>Category / Source</th>
                  <th>Fixed Workflow</th>
                  <th>Autonomous Agent</th>
                  <th>Diff (Agent − Fixed)</th>
                  <th>Winner</th>
                </tr>
              </thead>
              <tbody>
                {summary.cases.map((row) => (
                  <tr key={row.caseId}>
                    <td className="compare-mono">{row.caseId}</td>
                    <td>
                      <div className="compare-cell-main" style={{ textTransform: "capitalize" }}>
                        {row.category}
                      </div>
                      <div className="compare-cell-sub">{row.source}</div>
                    </td>
                    <td>
                      {row.fixed.status === "ok" ? (
                        <>
                          <div className="compare-cell-main compare-mono">
                            {row.fixed.composite.toFixed(3)}
                          </div>
                          <div className="compare-cell-sub">
                            {formatTokens(row.fixed.usage.totalTokens)} tok ·{" "}
                            {formatDuration(row.fixed.durationMs)}
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="pill pill-rose">error</span>
                          <div className="compare-cell-sub">{row.fixed.error}</div>
                        </>
                      )}
                    </td>
                    <td>
                      {row.agent.status === "ok" ? (
                        <>
                          <div className="compare-cell-main compare-mono">
                            {row.agent.composite.toFixed(3)}
                          </div>
                          <div className="compare-cell-sub">
                            {row.agent.llmCalls} LLM · {row.agent.toolCalls} tool ·{" "}
                            {formatTokens(row.agent.usage.totalTokens)} tok ·{" "}
                            {formatDuration(row.agent.durationMs)}
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="pill pill-rose">error</span>
                          <div className="compare-cell-sub">{row.agent.error}</div>
                        </>
                      )}
                    </td>
                    <td className="compare-mono">
                      {row.diff !== undefined ? (
                        <span
                          className={
                            row.diff >= 0.005
                              ? "compare-diff-agent"
                              : row.diff <= -0.005
                                ? "compare-diff-fixed"
                                : "compare-diff-tie"
                          }
                        >
                          {formatSigned(row.diff)}
                        </span>
                      ) : (
                        <span className="compare-cell-sub">n/a</span>
                      )}
                    </td>
                    <td>
                      {row.winner !== undefined ? (
                        <span className={winnerPillClass(row.winner)}>{row.winner}</span>
                      ) : (
                        <span className="pill pill-muted">n/a</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
