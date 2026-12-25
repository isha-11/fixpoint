import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Newsletter() {
  return (
    <main className="flex min-h-screen items-center bg-background px-10 text-foreground">
      <section
        aria-labelledby="nl-title"
        className="mx-auto grid w-full max-w-5xl grid-cols-2 items-center gap-10 rounded-2xl bg-primary px-14 py-16 text-primary-foreground"
      >
        <div className="grid gap-3">
          <h1 id="nl-title" className="text-4xl font-semibold tracking-tight">
            The Friday brief
          </h1>
          <p className="text-lg">
            One email a week with the best writing on product, design and engineering. Read by
            40,000 builders.
          </p>
        </div>
        <form className="grid gap-3" aria-label="Subscribe to the Friday brief">
          <div className="flex gap-2">
            <Input
              type="email"
              aria-label="Email address"
              placeholder="you@example.com"
              className="bg-background text-foreground"
            />
            <Button variant="secondary" type="submit">
              Subscribe
            </Button>
          </div>
          <p className="text-sm">No spam. Unsubscribe with one click.</p>
        </form>
      </section>
    </main>
  );
}
