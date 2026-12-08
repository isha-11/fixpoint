import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const plans = [
  { name: "Scale", price: "$99" },
  { name: "Team", price: "$29" },
  { name: "Starter", price: "$9" },
];

export default function Pricing() {
  return (
    <div className="flex min-h-screen flex-col-reverse bg-background">
      <header className="bg-primary px-10 py-16 text-primary-foreground">
        <h1 className="text-5xl font-bold tracking-tight">Simple pricing</h1>
      </header>
      <main className="grid grid-cols-1 gap-4 px-10 py-6">
        {plans.map((p) => (
          <Card key={p.name} className="flex-row items-center justify-between px-6">
            <CardHeader className="flex-1 px-0">
              <CardTitle>{p.name}</CardTitle>
            </CardHeader>
            <CardContent className="px-0 text-2xl font-semibold">{p.price}</CardContent>
            <Button>Choose {p.name}</Button>
          </Card>
        ))}
      </main>
    </div>
  );
}
