import { AlertTriangle, Check, Code2, Copy, Eye, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { BenchCaseOutcome, CaseTrace, GraderId, GraderResult } from "../types.js";

interface CaseDetailProps {
  runId: string;
  outcome: BenchCaseOutcome;
}

const GRADER_ORDER: readonly GraderId[] = [
  "compile",
  "render",
  "a11y",
  "components",
  "tokens",
  "visual",
];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function summarizeGraderDetails(result: GraderResult): string[] {
  const d = result.details;
  const items: string[] = [];

  if (result.grader === "compile") {
    const disallowed = [...asArray(d.disallowedImports), ...asArray(d.disallowed)];
    for (const item of disallowed) {
      if (!isRecord(item)) continue;
      const spec = asString(item.specifier) ?? "<unknown>";
      const line = asNumber(item.line);
      items.push(`${line !== undefined ? `L${line}: ` : ""}Disallowed import "${spec}"`);
    }
    for (const item of asArray(d.diagnostics)) {
      if (!isRecord(item)) continue;
      const line = asNumber(item.line);
      const code = asString(item.code) ?? "TS";
      const message = asString(item.message) ?? "TypeScript error";
      items.push(`${line !== undefined ? `L${line} ` : ""}[${code}] ${message}`);
    }
    const err = asString(d.error);
    if (err) items.push(err);
  } else if (result.grader === "render") {
    const err = asString(d.error);
    if (err) items.push(err);
    for (const b of asArray(d.buildErrors)) {
      const msg = asString(b);
      if (msg) items.push(`Build: ${msg}`);
    }
    for (const pe of asArray(d.pageErrors)) {
      if (!isRecord(pe)) continue;
      const msg = asString(pe.message);
      if (msg) items.push(`Runtime: ${msg}`);
    }
    for (const ce of asArray(d.consoleErrors)) {
      if (!isRecord(ce)) continue;
      const text = asString(ce.text);
      if (text) items.push(`Console: ${text}`);
    }
    if (d.mounted === false && items.length === 0) {
      items.push("Component failed to mount cleanly.");
    }
  } else if (result.grader === "a11y") {
    const err = asString(d.error);
    if (err) items.push(err);
    for (const v of asArray(d.violations)) {
      if (!isRecord(v)) continue;
      const id = asString(v.id) ?? "rule";
      const impact = asString(v.impact) ?? "minor";
      const help = asString(v.help) ?? "Accessibility violation";
      items.push(`[${impact}] ${id}: ${help}`);
    }
  } else if (result.grader === "components") {
    for (const el of asArray(d.rawElements)) {
      if (!isRecord(el)) continue;
      const tag = asString(el.tag) ?? "element";
      const suggested = asString(el.suggested) ?? "DS component";
      const line = asNumber(el.line);
      items.push(`${line !== undefined ? `L${line}: ` : ""}Replace <${tag}> with ${suggested}`);
    }
  } else if (result.grader === "tokens") {
    for (const hv of asArray(d.hardcodedValues)) {
      if (!isRecord(hv)) continue;
      const value = asString(hv.value) ?? "";
      const kind = asString(hv.kind) ?? "value";
      const line = asNumber(hv.line);
      items.push(`${line !== undefined ? `L${line}: ` : ""}Hardcoded ${kind} "${value}"`);
    }
  } else if (result.grader === "visual") {
    const ssim = asNumber(d.ssim) ?? result.score;
    if (ssim !== null && ssim !== undefined) {
      items.push(`SSIM similarity: ${ssim.toFixed(3)}`);
    }
    const reason = asString(d.reason);
    if (reason) items.push(reason);
  }

  return Array.from(new Set(items)).slice(0, 6);
}

export function CaseDetail({ runId, outcome }: CaseDetailProps) {
  const [trace, setTrace] = useState<CaseTrace | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIter, setSelectedIter] = useState<number>(1);
  const [copied, setCopied] = useState<boolean>(false);
  const [refImgError, setRefImgError] = useState<boolean>(false);
  const [candImgError, setCandImgError] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setTrace(null);
    setRefImgError(false);
    setCandImgError(false);
    setCopied(false);

    if (outcome.status === "error") {
      setLoading(false);
      return;
    }

    const traceUrl = `./data/runs/${encodeURIComponent(runId)}/cases/${encodeURIComponent(outcome.caseId)}/trace.json`;
    fetch(traceUrl)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Could not load trace.json (${res.status})`);
        }
        return res.json() as Promise<CaseTrace>;
      })
      .then((data) => {
        if (cancelled) return;
        setTrace(data);
        setSelectedIter(data.bestIteration || data.steps[0]?.iteration || 1);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [runId, outcome.caseId, outcome.status]);

  const activeStep =
    trace?.steps.find((s) => s.iteration === selectedIter) ?? trace?.steps[0] ?? null;

  const handleSelectIter = (iteration: number) => {
    setSelectedIter(iteration);
    setCandImgError(false);
    setCopied(false);
  };

  if (outcome.status === "error") {
    return (
      <div className="panel">
        <div className="detail-header">
          <div>
            <h2 className="detail-title">{outcome.caseId}</h2>
            <div className="detail-meta-row">
              <span className="pill pill-rose">Case Error</span>
              <span className="pill">{outcome.category}</span>
              <span className="pill">{outcome.source}</span>
            </div>
          </div>
        </div>
        <p style={{ color: "var(--rose)", marginTop: "16px" }}>{outcome.error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="panel">
        <p className="panel-subtitle">Loading trace for {outcome.caseId}…</p>
      </div>
    );
  }

  if (error || !trace || !activeStep) {
    return (
      <div className="panel">
        <div className="detail-header">
          <h2 className="detail-title">{outcome.caseId}</h2>
        </div>
        <p style={{ color: "var(--amber)", marginTop: "12px" }}>
          {error ?? "No trace steps found for this case."}
        </p>
      </div>
    );
  }

  const baseCaseUrl = `./data/runs/${encodeURIComponent(runId)}/cases/${encodeURIComponent(trace.caseId)}`;
  const refUrl = `${baseCaseUrl}/ref.png`;
  const candUrl = activeStep.screenshotFile ? `${baseCaseUrl}/${activeStep.screenshotFile}` : null;

  const graderMap = new Map(activeStep.report.results.map((r) => [r.grader, r] as const));
  const orderedGraders = GRADER_ORDER.map((id) => graderMap.get(id)).filter(
    (r): r is GraderResult => r !== undefined,
  );

  const handleCopyTsx = async () => {
    try {
      await navigator.clipboard.writeText(activeStep.tsx);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in insecure context.
    }
  };

  return (
    <div className="panel detail-stack">
      <div className="detail-header">
        <div>
          <h2 className="detail-title">{trace.caseId}</h2>
          <div className="detail-meta-row">
            <span className="pill">{trace.category}</span>
            <span className="pill">{trace.source}</span>
            <span className="pill">
              {trace.viewport.w}×{trace.viewport.h} · {trace.colorScheme}
            </span>
            <span className="pill pill-muted">stopped: {trace.stoppedReason}</span>
          </div>
        </div>
        <div className="detail-meta-row">
          <span className="pill">Iter 1: {outcome.initialComposite.toFixed(3)}</span>
          <span
            className={
              outcome.delta > 0.0005
                ? "pill pill-emerald"
                : outcome.delta < -0.0005
                  ? "pill pill-rose"
                  : "pill"
            }
          >
            Best: {outcome.bestComposite.toFixed(3)} ({outcome.delta >= 0 ? "+" : ""}
            {outcome.delta.toFixed(3)})
          </span>
        </div>
      </div>

      {/* Iteration Scrubber */}
      <div className="iter-tabs" role="tablist" aria-label="Repair iterations">
        {trace.steps.map((step) => {
          const isActive = step.iteration === activeStep.iteration;
          const isBest = step.iteration === trace.bestIteration;
          const phaseLabel = step.phase === "generate" ? "Generate" : "Repair";
          return (
            <button
              key={step.iteration}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`iter-tab${isActive ? " active" : ""}`}
              onClick={() => handleSelectIter(step.iteration)}
            >
              <span className="iter-tab-label">
                Iter {step.iteration} · {phaseLabel}
              </span>
              <span className="iter-tab-score">{step.report.composite.toFixed(3)}</span>
              {step.report.gatedBy && (
                <span className="pill pill-rose">gated: {step.report.gatedBy}</span>
              )}
              {isBest && !step.report.gatedBy && <span className="pill pill-emerald">best</span>}
            </button>
          );
        })}
      </div>

      {/* Side-by-side Screenshots */}
      <div className="screenshot-grid">
        <div className="screenshot-card">
          <div className="screenshot-head">
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Eye size={14} /> Target Reference (<code>ref.png</code>)
            </span>
            <span className="pill pill-muted">
              {trace.viewport.w}×{trace.viewport.h}
            </span>
          </div>
          <div className="screenshot-stage">
            {!refImgError ? (
              <img
                src={refUrl}
                alt={`Target reference for ${trace.caseId}`}
                className="screenshot-img"
                onError={() => setRefImgError(true)}
              />
            ) : (
              <div className="screenshot-empty">
                <AlertTriangle size={22} color="var(--amber)" />
                <div className="screenshot-empty-title" style={{ color: "var(--amber)" }}>
                  Reference screenshot unavailable
                </div>
                <p className="screenshot-empty-desc">
                  Run <code>pnpm web:sync</code> with <code>evals/datasets</code> present to bundle
                  reference images.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="screenshot-card">
          <div className="screenshot-head">
            <span>
              Candidate (<code>iter-{activeStep.iteration}.png</code>)
            </span>
            <span
              className={
                activeStep.report.gatedBy
                  ? "pill pill-rose"
                  : activeStep.report.composite >= 0.85
                    ? "pill pill-emerald"
                    : "pill pill-amber"
              }
            >
              composite {activeStep.report.composite.toFixed(3)}
            </span>
          </div>
          <div className="screenshot-stage">
            {candUrl && !candImgError ? (
              <img
                src={candUrl}
                alt={`Candidate iteration ${activeStep.iteration} for ${trace.caseId}`}
                className="screenshot-img"
                onError={() => setCandImgError(true)}
              />
            ) : (
              <div className="screenshot-empty">
                <ShieldAlert size={24} color="var(--rose)" />
                <div className="screenshot-empty-title">
                  Failed to render
                  {activeStep.report.gatedBy ? ` · gated by ${activeStep.report.gatedBy}` : ""}
                </div>
                <p className="screenshot-empty-desc">
                  This iteration did not produce a screenshot. Inspect the grader failures below to
                  see what the repair loop fixed next.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 6-Grader Breakdown */}
      <div>
        <div className="panel-header" style={{ marginBottom: "10px" }}>
          <h3 className="panel-title">6-Grader Breakdown (Iter {activeStep.iteration})</h3>
          <span className="panel-subtitle">
            {(activeStep.durationMs / 1000).toFixed(1)}s
            {activeStep.usage ? ` · ${activeStep.usage.totalTokens.toLocaleString()} tokens` : ""}
          </span>
        </div>
        <div className="graders-grid">
          {orderedGraders.map((g) => {
            const notes = summarizeGraderDetails(g);
            const statusClass = !g.applicable
              ? "pill pill-muted"
              : g.pass
                ? "pill pill-emerald"
                : "pill pill-rose";
            const statusLabel = !g.applicable ? "n/a" : g.pass ? "pass" : "fail";
            return (
              <div className="grader-card" key={g.grader}>
                <div className="grader-card-head">
                  <span className="grader-name">{g.grader}</span>
                  <div className="grader-badges">
                    <span className="pill">{g.score !== null ? g.score.toFixed(2) : "—"}</span>
                    <span className={statusClass}>{statusLabel}</span>
                  </div>
                </div>
                {notes.length > 0 ? (
                  <ul className="grader-notes">
                    {notes.map((line) => (
                      <li key={`${g.grader}-${line}`}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="grader-ok-text">
                    {!g.applicable
                      ? "Not applicable for this case."
                      : g.pass
                        ? "Passed with no issues."
                        : "Failed without detailed diagnostics."}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Generated TSX Viewer */}
      <div className="code-card">
        <div className="code-head">
          <span className="code-title">
            <Code2 size={14} /> Generated TSX — Iter {activeStep.iteration}
          </span>
          <button type="button" className="btn-copy" onClick={() => void handleCopyTsx()}>
            {copied ? <Check size={13} color="var(--emerald)" /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy TSX"}
          </button>
        </div>
        <pre className="code-pre">
          <code>{activeStep.tsx}</code>
        </pre>
      </div>
    </div>
  );
}
