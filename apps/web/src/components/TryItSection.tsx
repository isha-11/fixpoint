import { Check, Copy, Terminal } from "lucide-react";
import { useState } from "react";

interface CommandSpec {
  id: string;
  title: string;
  description: string;
  command: string;
}

const COMMANDS: readonly CommandSpec[] = [
  {
    id: "env",
    title: "1. Add a free Gemini API key",
    description: "Create .env.local at the repository root (free tier, $0 cost).",
    command: 'GEMINI_API_KEY="your-free-google-ai-studio-key"',
  },
  {
    id: "workflow",
    title: "2. Run the generate → grade → repair loop",
    description: "Generate a shadcn/ui React component from a prompt or screenshot.",
    command:
      'pnpm workflow:run --model gemini:gemini-3.5-flash-lite --description "Billing settings card with plan usage and upgrade CTA" --out ./out',
  },
  {
    id: "bench",
    title: "3. Run a FixpointBench slice & sync UI",
    description: "Benchmark 1-shot vs. repair loop locally and refresh this static showcase.",
    command:
      "pnpm bench:run --model gemini:gemini-3.5-flash-lite --limit 5 --delay-ms 4000 --local && pnpm web:sync",
  },
];

export function TryItSection() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (spec: CommandSpec) => {
    try {
      await navigator.clipboard.writeText(spec.command);
      setCopiedId(spec.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === spec.id ? null : current));
      }, 1800);
    } catch {
      // Clipboard unavailable in insecure context.
    }
  };

  return (
    <section className="panel" aria-label="Run Fixpoint yourself">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <Terminal size={15} /> Run Fixpoint Yourself ($0 Free Tier)
          </h2>
          <p className="panel-subtitle">
            Reproduce FixpointBench or run the repair loop on your own prompts using a free API key.
          </p>
        </div>
      </div>

      <div className="commands-grid">
        {COMMANDS.map((spec) => {
          const isCopied = copiedId === spec.id;
          return (
            <div className="command-card" key={spec.id}>
              <div className="command-card-head">
                <span className="command-step">{spec.title}</span>
                <button type="button" className="btn-copy" onClick={() => void handleCopy(spec)}>
                  {isCopied ? <Check size={13} color="var(--emerald)" /> : <Copy size={13} />}
                  {isCopied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="command-desc">{spec.description}</p>
              <pre className="command-pre">
                <code>{spec.command}</code>
              </pre>
            </div>
          );
        })}
      </div>
    </section>
  );
}
