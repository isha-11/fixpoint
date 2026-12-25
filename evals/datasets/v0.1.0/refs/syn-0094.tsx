import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";

const metrics = [
  ["Visitors", "48,219", "+12% vs previous 14 days"],
  ["Page views", "131,904", "+8%"],
  ["Bounce rate", "41.3%", "−2.1 points"],
  ["Avg. session", "3m 12s", "+14s"],
];
const visitors = [
  2810, 3120, 3302, 2950, 2410, 2120, 3450, 3610, 3720, 3580, 3890, 2730, 2480, 4010,
].map((v, i) => ({ day: `${i + 2} Jan`, v }));
const config = { v: { label: "Visitors", color: "var(--chart-2)" } } satisfies ChartConfig;

export default function DarkAnalytics() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background p-8 text-foreground">
      <h1 className="text-2xl font-semibold">Analytics · fieldnote.app</h1>
      <div className="grid grid-cols-4 gap-4">
        {metrics.map(([l, v, d]) => (
          <Card key={l} className="gap-2">
            <CardHeader>
              <CardDescription>{l}</CardDescription>
              <CardTitle className="text-2xl">{v}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">{d}</CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Visitors, last 14 days</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={config}
            className="h-72 w-full"
            role="img"
            aria-label="Area chart of daily visitors over 14 days, between about 2,100 and 4,000, with dips at weekends"
          >
            <AreaChart data={visitors} accessibilityLayer={false}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} interval={1} />
              <YAxis tickLine={false} axisLine={false} width={40} />
              <Area
                dataKey="v"
                type="monotone"
                fill="var(--color-v)"
                fillOpacity={0.25}
                stroke="var(--color-v)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </main>
  );
}
