import { Footprints, Moon, Timer } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const goals = [
  { icon: Footprints, label: "Steps", value: "8,412", goal: "10,000", pct: 84 },
  { icon: Timer, label: "Active minutes", value: "42", goal: "30", pct: 100 },
  { icon: Moon, label: "Sleep", value: "6h 50m", goal: "8h", pct: 85 },
];
const week = [
  ["Mon", 60],
  ["Tue", 85],
  ["Wed", 40],
  ["Thu", 95],
  ["Fri", 70],
  ["Sat", 30],
  ["Sun", 55],
] as const;
const heights: Record<number, string> = {
  30: "h-12",
  40: "h-16",
  55: "h-20",
  60: "h-24",
  70: "h-28",
  85: "h-32",
  95: "h-36",
};

export default function Fitness() {
  return (
    <main className="grid min-h-screen content-start gap-6 bg-background p-10 text-foreground">
      <div className="grid gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">Good morning, Sofia</h1>
        <p className="text-muted-foreground">
          Thursday 15 January · You hit 1 of 3 goals yesterday.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {goals.map((g) => (
          <Card key={g.label}>
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <g.icon className="size-4" aria-hidden="true" />
                {g.label}
              </CardDescription>
              <CardTitle className="text-3xl">{g.value}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Progress value={g.pct} aria-label={`${g.label}: ${g.pct}% of goal`} />
              <p className="text-sm text-muted-foreground">Goal {g.goal}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Activity this week</h2>
          </CardTitle>
          <CardDescription>Active minutes per day</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex h-44 items-end justify-between gap-6 px-6">
            {week.map(([d, v]) => (
              <li key={d} className="flex flex-1 flex-col items-center gap-2">
                <span className="sr-only">
                  {d}: {v} minutes
                </span>
                <span className={`w-full rounded-md bg-chart-3 ${heights[v]}`} aria-hidden="true" />
                <span className="text-sm text-muted-foreground" aria-hidden="true">
                  {d}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}
