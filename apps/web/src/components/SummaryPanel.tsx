import { Cpu, Layers, Sparkles, TrendingUp } from "lucide-react";
import type { BenchRunSummary, Category, CategorySummary } from "../types.js";

interface SummaryPanelProps {
  summary: BenchRunSummary;
}

function formatPct(score: number): string {
  return `${(score * 100).toFixed(1)}%`;
}

function formatDelta(delta: number): string {
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${(delta * 100).toFixed(1)} pts`;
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

export function SummaryPanel({ summary }: SummaryPanelProps) {
  const categoryEntries = Object.entries(summary.byCategory).filter(
    (entry): entry is [Category, CategorySummary] => entry[1] !== undefined,
  );

  const deltaClass =
    summary.meanDelta > 0.0005
      ? "pill pill-emerald"
      : summary.meanDelta < -0.0005
        ? "pill pill-rose"
        : "pill pill-muted";

  const improvedPct =
    summary.casesSucceeded > 0
      ? Math.round((summary.improvedCount / summary.casesSucceeded) * 100)
      : 0;

  return (
    <section className="panel" aria-label="Benchmark summary">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Benchmark Overview</h2>
          <p className="panel-subtitle">
            Dataset {summary.meta.datasetVersion} · split <code>{summary.meta.split}</code> · max{" "}
            {summary.meta.maxIterations} iterations · render <code>{summary.meta.renderMode}</code>
          </p>
        </div>
        <div className="bar-legend">
          <span>
            <span className="legend-dot" style={{ background: "rgba(161, 161, 170, 0.7)" }} />
            Iter 1 (1-Shot)
          </span>
          <span>
            <span className="legend-dot" style={{ background: "var(--emerald)" }} />
            Best (Repair Loop)
          </span>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>1-Shot Mean (Iter 1)</span>
            <Layers size={15} />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{formatPct(summary.meanInitialComposite)}</span>
          </div>
          <div className="kpi-meta">
            Composite {summary.meanInitialComposite.toFixed(3)} across {summary.casesSucceeded}{" "}
            cases
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Repair Loop Mean (Best)</span>
            <TrendingUp size={15} />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{formatPct(summary.meanBestComposite)}</span>
            <span className={deltaClass}>{formatDelta(summary.meanDelta)}</span>
          </div>
          <div className="kpi-meta">
            Composite {summary.meanBestComposite.toFixed(3)} · target reached{" "}
            {summary.targetReachedCount}/{summary.casesSucceeded}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Cases Improved</span>
            <Sparkles size={15} />
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">
              {summary.improvedCount}/{summary.casesSucceeded}
            </span>
            <span className="pill pill-emerald">{improvedPct}%</span>
          </div>
          <div className="kpi-meta">
            {summary.casesFailed > 0
              ? `${summary.casesFailed} case error(s) · ${summary.casesTotal} total`
              : `${summary.casesTotal} cases evaluated, 0 errors`}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Model &amp; Tokens</span>
            <Cpu size={15} />
          </div>
          <div className="kpi-value-sm">{summary.meta.model}</div>
          <div className="kpi-meta">
            {formatTokens(summary.totalUsage.totalTokens)} tokens (in{" "}
            {formatTokens(summary.totalUsage.inputTokens)} / out{" "}
            {formatTokens(summary.totalUsage.outputTokens)}) ·{" "}
            {formatDuration(summary.totalDurationMs)}
          </div>
        </div>
      </div>

      {categoryEntries.length > 0 && (
        <div style={{ marginTop: "20px" }}>
          <div className="panel-header" style={{ marginBottom: "12px" }}>
            <h3 className="panel-title">Score by Category</h3>
          </div>
          <div className="category-list">
            {categoryEntries.map(([category, stats]) => {
              const initPct = Math.max(0, Math.min(100, stats.meanInitialComposite * 100));
              const bestPct = Math.max(0, Math.min(100, stats.meanBestComposite * 100));
              const catDeltaClass =
                stats.meanDelta > 0.0005
                  ? "pill pill-emerald"
                  : stats.meanDelta < -0.0005
                    ? "pill pill-rose"
                    : "pill pill-muted";
              return (
                <div className="category-row" key={category}>
                  <div className="category-row-head">
                    <span className="category-name">
                      {category}
                      <span className="category-count">({stats.succeeded})</span>
                    </span>
                    <span className="category-scores">
                      <span>{stats.meanInitialComposite.toFixed(2)}</span>
                      <span>→</span>
                      <strong style={{ color: "var(--text)" }}>
                        {stats.meanBestComposite.toFixed(2)}
                      </strong>
                      <span className={catDeltaClass}>{formatDelta(stats.meanDelta)}</span>
                    </span>
                  </div>
                  <div className="bar-track" aria-hidden="true">
                    <div className="bar-best" style={{ width: `${bestPct}%` }} />
                    <div className="bar-initial" style={{ width: `${initPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
