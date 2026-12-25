import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function Hero() {
  return (
    <main className="min-h-screen bg-background px-10 pt-16 text-foreground">
      <section className="mx-auto grid max-w-3xl justify-items-center gap-6 text-center">
        <Badge variant="outline">New: real-time collaboration is here</Badge>
        <h1 className="text-6xl font-semibold tracking-tight">
          Plan, write and ship
          <br />
          in one calm workspace
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Fieldnote brings your roadmap, docs and decisions together so the whole team knows what is
          happening and why.
        </p>
        <div className="flex gap-3">
          <Button size="lg">
            Start free trial
            <ArrowRight aria-hidden="true" />
          </Button>
          <Button size="lg" variant="outline">
            Book a demo
          </Button>
        </div>
      </section>
      <div
        className="mx-auto mt-12 grid max-w-5xl grid-cols-4 gap-4 rounded-t-xl border border-b-0 bg-card p-6 shadow-lg"
        aria-hidden="true"
      >
        <div className="grid content-start gap-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="col-span-3 grid gap-4">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </div>
      </div>
    </main>
  );
}
