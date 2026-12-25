import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";

const latency = Array.from({ length: 24 }, (_, h) => ({
  hour: `${String(h).padStart(2, "0")}:00`,
  p95: Math.round(180 + 60 * Math.sin((h - 6) / 3.8) + (h === 14 ? 120 : 0)),
}));
const config = { p95: { label: "p95 latency", color: "var(--chart-1)" } } satisfies ChartConfig;
const hosts = [
  { name: "api-1", cpu: 62, mem: 71, disk: 40 },
  { name: "api-2", cpu: 58, mem: 69, disk: 41 },
  { name: "worker-1", cpu: 91, mem: 54, disk: 77 },
  { name: "db-primary", cpu: 37, mem: 82, disk: 63 },
];

export default function Monitoring() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background p-8 text-foreground">
      <h1 className="text-2xl font-semibold">Monitoring</h1>
      <Card className="gap-2">
        <CardHeader>
          <CardTitle>
            <h2>Request latency (p95), last 24 hours</h2>
          </CardTitle>
          <CardDescription>Milliseconds · spike at 14:00</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={config}
            className="h-56 w-full"
            role="img"
            aria-label="Line chart of p95 latency over 24 hours, between about 120 and 240 milliseconds with a spike to about 360 at 14:00"
          >
            <LineChart data={latency} accessibilityLayer={false}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="hour" tickLine={false} axisLine={false} interval={3} />
              <YAxis tickLine={false} axisLine={false} width={36} />
              <Line
                dataKey="p95"
                type="monotone"
                stroke="var(--color-p95)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <div className="grid grid-cols-4 gap-4">
        {hosts.map((h) => (
          <Card key={h.name} className="gap-3">
            <CardHeader>
              <CardTitle className="font-mono">
                <h2>{h.name}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              {(
                [
                  ["CPU", h.cpu],
                  ["Memory", h.mem],
                  ["Disk", h.disk],
                ] as const
              ).map(([label, v]) => (
                <div key={label} className="grid gap-1">
                  <div className="flex justify-between">
                    <span>{label}</span>
                    <span className="font-medium">{v}%</span>
                  </div>
                  <Progress value={v} aria-label={`${h.name} ${label} usage`} />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
