import { Info, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

const row = [
  "Harbour Lights",
  "The Long Shore",
  "Saltwater",
  "North Window",
  "Fog Season",
  "Last Ferry",
];

export default function Streaming() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section
        aria-labelledby="featured"
        className="relative flex h-120 items-end bg-muted px-12 pb-12"
      >
        <div className="grid max-w-xl gap-4">
          <p className="text-sm font-semibold tracking-widest">NEW SERIES</p>
          <h1 id="featured" className="text-5xl font-bold tracking-tight">
            The Long Shore
          </h1>
          <p className="text-lg">
            A lighthouse keeper's daughter returns to the island she left twenty years ago, and
            finds the light still burning.
          </p>
          <div className="flex gap-3">
            <Button size="lg">
              <Play aria-hidden="true" />
              Play
            </Button>
            <Button size="lg" variant="secondary">
              <Info aria-hidden="true" />
              More info
            </Button>
          </div>
        </div>
      </section>
      <section aria-labelledby="continue" className="grid gap-3 px-12 py-6">
        <h2 id="continue" className="text-xl font-semibold">
          Continue watching
        </h2>
        <ul className="grid grid-cols-6 gap-3">
          {row.map((t) => (
            <li key={t} className="grid gap-2">
              <div className="aspect-video rounded-md bg-secondary" aria-hidden="true" />
              <span className="text-sm">{t}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
