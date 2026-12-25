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

const plans = [
  {
    name: "Free",
    price: "$0",
    desc: "For hobby projects.",
    features: ["1 project", "Community support", "7-day history"],
  },
  {
    name: "Pro",
    price: "$16",
    desc: "For professionals and small teams.",
    features: ["Unlimited projects", "Email support", "Unlimited history", "Custom domains"],
    best: true,
  },
];

export default function DarkPricing() {
  return (
    <main className="min-h-screen bg-background px-10 py-14 text-foreground">
      <div className="mx-auto grid max-w-3xl gap-10">
        <div className="grid gap-3 text-center">
          <h1 className="text-4xl font-semibold tracking-tight">Pick a plan</h1>
          <p className="text-muted-foreground">Upgrade, downgrade or cancel at any time.</p>
        </div>
        <div className="grid grid-cols-2 items-start gap-6">
          {plans.map((p) => (
            <Card key={p.name} className={p.best ? "border-primary" : ""}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <h2>{p.name}</h2>
                  {p.best && <Badge>Best value</Badge>}
                </CardTitle>
                <CardDescription>{p.desc}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <p>
                  <span className="text-4xl font-semibold">{p.price}</span>
                  <span className="text-muted-foreground"> / month</span>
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
                <Button className="w-full" variant={p.best ? "default" : "outline"}>
                  {p.best ? "Upgrade to Pro" : "Get started"}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
