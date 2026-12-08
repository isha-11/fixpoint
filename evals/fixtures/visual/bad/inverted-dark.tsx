import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

const plans = [
  { name: "Starter", price: "$9", blurb: "For individuals", features: ["1 project", "Email support"] },
  { name: "Team", price: "$29", blurb: "For small teams", features: ["10 projects", "Chat support"] },
  { name: "Scale", price: "$99", blurb: "For organizations", features: ["Unlimited projects", "SSO"] },
];

export default function Pricing() {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="bg-primary px-10 py-16 text-primary-foreground">
        <h1 className="text-5xl font-bold tracking-tight">Simple pricing</h1>
        <p className="mt-4 max-w-xl text-lg opacity-80">Pick a plan. Change it any time.</p>
      </header>
      <main className="grid grid-cols-3 gap-6 px-10 py-10">
        {plans.map((p) => (
          <Card key={p.name}>
            <CardHeader>
              <CardTitle>{p.name}</CardTitle>
              <CardDescription>{p.blurb}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <span className="text-4xl font-semibold">{p.price}</span>
              {p.features.map((f) => (
                <span key={f} className="flex items-center gap-2 text-sm">
                  <Check className="size-4" aria-hidden="true" />
                  {f}
                </span>
              ))}
            </CardContent>
            <CardFooter>
              <Button className="w-full">Choose {p.name}</Button>
            </CardFooter>
          </Card>
        ))}
      </main>
      <footer className="mx-10 rounded-lg bg-muted px-10 py-8 text-foreground">
        All plans include a 14-day trial.
      </footer>
    </div>
  );
}
