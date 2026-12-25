import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";

const months = [
  { m: "Aug", revenue: 82, expenses: 61 },
  { m: "Sep", revenue: 91, expenses: 64 },
  { m: "Oct", revenue: 88, expenses: 70 },
  { m: "Nov", revenue: 104, expenses: 72 },
  { m: "Dec", revenue: 117, expenses: 80 },
  { m: "Jan", revenue: 96, expenses: 75 },
];
const config = {
  revenue: { label: "Revenue", color: "var(--chart-2)" },
  expenses: { label: "Expenses", color: "var(--chart-1)" },
} satisfies ChartConfig;
const budgets = [
  ["Engineering", 182, 240],
  ["Marketing", 96, 110],
  ["Sales", 74, 120],
  ["Operations", 41, 60],
] as const;

export default function Finance() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background p-8 text-foreground">
      <h1 className="text-2xl font-semibold">Finance</h1>
      <div className="grid grid-cols-5 gap-4">
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>
              <h2>Revenue and expenses</h2>
            </CardTitle>
            <CardDescription>Thousands of euros, last six months</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={config}
              className="h-80 w-full"
              role="img"
              aria-label="Grouped bar chart: revenue exceeds expenses every month, peaking in December at 117 thousand against 80 thousand"
            >
              <BarChart data={months} accessibilityLayer={false}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="revenue"
                  fill="var(--color-revenue)"
                  radius={4}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="expenses"
                  fill="var(--color-expenses)"
                  radius={4}
                  isAnimationActive={false}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>
              <h2>Budget, year to date</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            {budgets.map(([dept, spent, budget]) => (
              <div key={dept} className="grid gap-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{dept}</span>
                  <span>
                    €{spent}k of €{budget}k
                  </span>
                </div>
                <Progress value={(spent / budget) * 100} aria-label={`${dept} budget used`} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
