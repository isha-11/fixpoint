import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const cats = [
  ["Rent", 950],
  ["Groceries", 312],
  ["Eating out", 148],
  ["Transport", 96],
  ["Subscriptions", 54],
  ["Other", 120],
] as const;
const total = cats.reduce((s, [, v]) => s + v, 0);

export default function MobileExpenses() {
  return (
    <main className="grid min-h-screen content-start gap-5 bg-background px-5 py-8 text-foreground">
      <h1 className="text-2xl font-semibold">January spending</h1>
      <Card>
        <CardHeader>
          <CardDescription>Spent so far</CardDescription>
          <CardTitle className="text-4xl tracking-tight">
            €{total.toLocaleString("en-US")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Progress value={(total / 2200) * 100} aria-label="Budget used" />
          <p className="text-sm text-muted-foreground">of €2,200 budget · 16 days left</p>
        </CardContent>
      </Card>
      <section aria-labelledby="cats" className="grid gap-4">
        <h2 id="cats" className="font-semibold">
          By category
        </h2>
        <ul className="grid gap-4">
          {cats.map(([name, v]) => (
            <li key={name} className="grid gap-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{name}</span>
                <span>€{v}</span>
              </div>
              <Progress
                value={(v / total) * 100}
                aria-label={`${name}: ${Math.round((v / total) * 100)}% of spending`}
              />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
