import { Flame, Route, Timer } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const tiles = [
  { icon: Flame, label: "Calories", value: "1,842", unit: "kcal" },
  { icon: Route, label: "Distance", value: "6.2", unit: "km" },
  { icon: Timer, label: "Active", value: "42", unit: "min" },
];

export default function MobileFitness() {
  return (
    <main className="grid min-h-screen content-start gap-5 bg-background px-5 py-8 text-foreground">
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">Thursday, 15 January</p>
        <h1 className="text-2xl font-semibold">Today</h1>
      </div>
      <Card>
        <CardHeader>
          <CardDescription>Steps</CardDescription>
          <CardTitle className="text-5xl tracking-tight">8,412</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Progress value={84} aria-label="Steps: 84% of daily goal" className="h-3" />
          <p className="text-sm text-muted-foreground">1,588 to go · goal 10,000</p>
        </CardContent>
      </Card>
      <div className="grid gap-3">
        {tiles.map((t) => (
          <Card key={t.label} className="flex-row items-center gap-4 px-5 py-4">
            <span className="flex size-10 items-center justify-center rounded-full bg-secondary">
              <t.icon className="size-5" aria-hidden="true" />
            </span>
            <span className="flex-1 text-sm font-medium">{t.label}</span>
            <span>
              <span className="text-xl font-semibold">{t.value}</span>{" "}
              <span className="text-sm text-muted-foreground">{t.unit}</span>
            </span>
          </Card>
        ))}
      </div>
    </main>
  );
}
