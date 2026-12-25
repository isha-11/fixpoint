export type GraderId = "compile" | "render" | "a11y" | "visual" | "tokens" | "components";

export type GatedBy = "compile" | "render" | "content";

export type BenchSource = "synthetic" | "real";

export type BenchSplit = "dev" | "heldout" | "all";

export type Category =
  | "form"
  | "data"
  | "navigation"
  | "marketing"
  | "dashboard"
  | "feedback"
  | "layout"
  | "dark";

export type CompareVerdict = "agent_wins" | "fixed_wins" | "tie";

export type CaseWinner = "agent" | "fixed" | "tie";

export interface SyncRunEntry {
  id: string;
  label: string;
  model: string;
  datasetVersion: string;
  split: string;
  maxIterations: number;
  renderMode: string;
  startedAt: string;
  casesTotal: number;
  casesSucceeded: number;
  meanInitialComposite: number;
  meanBestComposite: number;
  meanDelta: number;
  improvedCount: number;
}

export interface SyncComparisonEntry {
  id: string;
  label: string;
  model: string;
  datasetVersion: string;
  split: string;
  budget: number;
  startedAt: string;
  casesCompared: number;
  fixedMeanComposite: number;
  agentMeanComposite: number;
  agentMinusFixed: number;
  agentWins: number;
  fixedWins: number;
  ties: number;
  verdict: CompareVerdict;
}

export interface SyncManifest {
  generatedAt: string;
  runs: SyncRunEntry[];
  comparisons?: SyncComparisonEntry[];
}

export interface WorkflowTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface BenchRunMeta {
  model: string;
  datasetVersion: string;
  split: BenchSplit;
  final: boolean;
  maxIterations: number;
  targetScore: number;
  renderMode: "docker" | "local";
  supportsVision: boolean;
  delayMs: number;
  startedAt: string;
  finishedAt: string;
  paidSpendUsd?: number;
}

export interface BenchCaseSuccess {
  caseId: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  status: "ok";
  initialComposite: number;
  bestComposite: number;
  delta: number;
  bestIteration: number;
  iterations: number;
  stoppedReason: string;
  initialGatedBy?: GatedBy;
  bestGatedBy?: GatedBy;
  usage: WorkflowTokenUsage;
  durationMs: number;
}

export interface BenchCaseError {
  caseId: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  status: "error";
  error: string;
  durationMs: number;
}

export type BenchCaseOutcome = BenchCaseSuccess | BenchCaseError;

export interface CategorySummary {
  count: number;
  succeeded: number;
  failed: number;
  meanInitialComposite: number;
  meanBestComposite: number;
  meanDelta: number;
}

export interface BenchRunSummary {
  meta: BenchRunMeta;
  casesTotal: number;
  casesSucceeded: number;
  casesFailed: number;
  meanInitialComposite: number;
  meanBestComposite: number;
  meanDelta: number;
  improvedCount: number;
  targetReachedCount: number;
  byCategory: Partial<Record<Category, CategorySummary>>;
  totalUsage: WorkflowTokenUsage;
  totalDurationMs: number;
  cases: BenchCaseOutcome[];
}

export interface GraderResult {
  grader: GraderId;
  applicable: boolean;
  pass: boolean;
  score: number | null;
  details: Record<string, unknown>;
  durationMs: number;
}

export interface GradeReport {
  caseId: string;
  datasetVersion: string;
  graderVersion: string;
  results: GraderResult[];
  composite: number;
  gatedBy?: GatedBy;
  screenshotPath: string;
  weights: {
    visual: number;
    a11y: number;
    tokens: number;
    components: number;
  };
}

export interface TraceStep {
  iteration: number;
  phase: "generate" | "repair";
  tsx: string;
  report: GradeReport;
  usage?: WorkflowTokenUsage;
  durationMs: number;
  screenshotFile?: string;
}

export interface CaseTrace {
  caseId: string;
  datasetVersion: string;
  model: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  viewport: { w: number; h: number };
  colorScheme: "light" | "dark";
  stoppedReason: string;
  bestIteration: number;
  totalUsage: WorkflowTokenUsage;
  totalDurationMs: number;
  steps: TraceStep[];
}

export interface CompareMeta {
  model: string;
  datasetVersion: string;
  split: BenchSplit;
  final: boolean;
  budget: number;
  targetScore: number;
  renderMode: "docker" | "local";
  supportsVision: boolean;
  delayMs: number;
  startedAt: string;
  finishedAt: string;
  paidSpendUsd?: number;
}

export type CompareFixedOutcome =
  | {
      status: "ok";
      composite: number;
      initialComposite: number;
      iterations: number;
      gatedBy?: string;
      stoppedReason: string;
      usage: WorkflowTokenUsage;
      durationMs: number;
    }
  | {
      status: "error";
      error: string;
      durationMs: number;
    };

export type CompareAgentOutcome =
  | {
      status: "ok";
      composite: number;
      evaluations: number;
      llmCalls: number;
      toolCalls: number;
      gatedBy?: string;
      stoppedReason: string;
      usage: WorkflowTokenUsage;
      durationMs: number;
    }
  | {
      status: "error";
      error: string;
      durationMs: number;
    };

export interface CompareCaseRow {
  caseId: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  fixed: CompareFixedOutcome;
  agent: CompareAgentOutcome;
  diff?: number;
  winner?: CaseWinner;
}

export interface CompareSummary {
  meta: CompareMeta;
  casesTotal: number;
  casesCompared: number;
  fixedMeanComposite: number;
  agentMeanComposite: number;
  agentMinusFixed: number;
  agentWins: number;
  fixedWins: number;
  ties: number;
  fixedTotalTokens: number;
  agentTotalTokens: number;
  fixedTotalDurationMs: number;
  agentTotalDurationMs: number;
  verdict: CompareVerdict;
  cases: CompareCaseRow[];
}
