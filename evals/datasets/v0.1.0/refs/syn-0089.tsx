import { ArrowLeft, Share } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function MobileArticle() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-2 py-1">
        <Button variant="ghost" size="icon" aria-label="Back">
          <ArrowLeft />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Share">
          <Share />
        </Button>
      </header>
      <main>
        <article className="grid gap-4 px-5 py-5">
          <Badge variant="secondary">Engineering</Badge>
          <h1 className="text-2xl font-semibold leading-tight">How we cut search latency by 70%</h1>
          <p className="text-sm text-muted-foreground">Daniel Kim · 8 January 2026</p>
          <div className="aspect-video rounded-lg bg-muted" aria-hidden="true" />
          <p className="leading-7">
            Search used to be the slowest thing in the product. Typing a query and waiting a second
            and a half for results felt broken, and people told us so.
          </p>
          <h2 className="text-lg font-semibold">Where the time went</h2>
          <p className="leading-7">
            Profiling showed that most of the latency came from ranking, not retrieval. We were
            scoring every candidate twice.
          </p>
        </article>
      </main>
    </div>
  );
}
