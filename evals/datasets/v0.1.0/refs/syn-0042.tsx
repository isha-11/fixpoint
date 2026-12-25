import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const plans = [
  {
    name: "Starter",
    price: 0,
    desc: "For individuals getting organised.",
    features: ["3 projects", "1 GB storage", "Community support"],
  },
  {
    name: "Team",
    price: 12,
    desc: "For teams that ship together.",
    features: ["Unlimited projects", "100 GB storage", "Guest access", "Priority support"],
    popular: true,
  },
  {
    name: "Business",
    price: 24,
    desc: "For companies with security needs.",
    features: ["Everything in Team", "Single sign-on", "Audit log", "99.9% uptime SLA"],
  },
];

export default function Pricing() {
  return (
    <main className="min-h-screen bg-background px-10 py-12 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-8">
        <div className="grid justify-items-center gap-4 text-center">
          <h1 className="text-4xl font-semibold tracking-tight">Simple pricing</h1>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">Monthly</span>
            <Switch id="yearly" defaultChecked aria-label="Bill yearly" />
            <span className="text-sm font-medium">Yearly (save 20%)</span>
          </div>
        </div>
        <div className="grid grid-cols-3 items-start gap-6">
          {plans.map((p) => (
            <Card key={p.name} className={cn(p.popular && "border-primary shadow-lg")}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <h2>{p.name}</h2>
                  {p.popular && <Badge>Most popular</Badge>}
                </CardTitle>
                <CardDescription>{p.desc}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <p>
                  <span className="text-4xl font-semibold">${p.price}</span>
                  <span className="text-muted-foreground"> / user / month</span>
                </p>
                <ul className="grid gap-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="size-4" aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button className="w-full" variant={p.popular ? "default" : "outline"}>
                  {p.price === 0 ? "Start for free" : `Choose ${p.name}`}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
