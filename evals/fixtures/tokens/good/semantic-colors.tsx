import { Button } from "@/components/ui/button";

export default function Banner() {
  return (
    <main className="bg-background p-8 text-foreground">
      <section className="flex items-center justify-between gap-6 rounded-lg border border-border bg-muted p-6 shadow-sm">
        <div className="grid gap-1">
          <h1 className="text-lg font-semibold">Upgrade available</h1>
          <p className="text-sm text-muted-foreground">Version 2.4 adds offline mode.</p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">Update</Button>
      </section>
    </main>
  );
}
