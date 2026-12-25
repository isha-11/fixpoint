import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const plans = [
  { name: "Basic", price: "$4", features: ["5 spots", "Daily forecast"] },
  {
    name: "Pro",
    price: "$8",
    features: ["Unlimited spots", "Hourly forecast", "Swell alerts"],
    rec: true,
  },
];

export default function MobilePricing() {
  return (
    <main className="grid min-h-screen content-start gap-5 bg-background px-5 py-8 text-foreground">
      <h1 className="text-center text-2xl font-semibold">Choose your plan</h1>
      <Tabs defaultValue="yearly" className="items-center">
        <TabsList aria-label="Billing period">
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
          <TabsTrigger value="yearly">Yearly</TabsTrigger>
        </TabsList>
        <TabsContent value="yearly" className="grid w-full gap-5">
          {plans.map((p) => (
            <Card key={p.name} className={p.rec ? "border-primary" : ""}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <h2>{p.name}</h2>
                  {p.rec && <Badge>Recommended</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <p>
                  <span className="text-3xl font-semibold">{p.price}</span>
                  <span className="text-muted-foreground"> / month, billed yearly</span>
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
                <Button className="w-full" variant={p.rec ? "default" : "outline"}>
                  Choose {p.name}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </main>
  );
}
