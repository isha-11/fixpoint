import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

function Feature({ children }: { children: string }) {
  return (
    <span className="flex items-center gap-2 text-sm">
      <Check className="size-4" aria-hidden="true" />
      {children}
    </span>
  );
}

function Plan(props: { name: string; price: string; blurb: string; a: string; b: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{props.name}</CardTitle>
        <CardDescription>{props.blurb}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <span className="text-4xl font-semibold">{props.price}</span>
        <Feature>{props.a}</Feature>
        <Feature>{props.b}</Feature>
      </CardContent>
      <CardFooter>
        <Button className="w-full">Choose {props.name}</Button>
      </CardFooter>
    </Card>
  );
}

export default function Pricing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="text-primary-foreground bg-primary py-16 px-10">
        <h1 className="tracking-tight font-bold text-5xl">Simple pricing</h1>
        <p className="opacity-80 text-lg max-w-xl mt-4">Pick a plan. Change it any time.</p>
      </header>
      <main className="gap-6 grid grid-cols-3 py-10 px-10">
        <Plan name="Starter" price="$9" blurb="For individuals" a="1 project" b="Email support" />
        <Plan name="Team" price="$29" blurb="For small teams" a="10 projects" b="Chat support" />
        <Plan name="Scale" price="$99" blurb="For organizations" a="Unlimited projects" b="SSO" />
      </main>
      <footer className="text-foreground bg-muted rounded-lg py-8 px-10 mx-10">
        All plans include a 14-day trial.
      </footer>
    </div>
  );
}
