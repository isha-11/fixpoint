import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const months = ["Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan"];
const values = [41.2, 42.8, 40.1, 43.9, 45.3, 44.7, 47.2, 48.9, 47.5, 50.2, 52.8, 54.1];
const series = months.map((m, i) => ({ m, value: values[i] }));
const config = {
  value: { label: "Portfolio value", color: "var(--chart-2)" },
} satisfies ChartConfig;
const holdings = [
  ["Global equity index", 48, "€112.40", "+0.8%"],
  ["Euro government bonds", 22, "€98.15", "−0.1%"],
  ["Emerging markets", 12, "€41.02", "+1.6%"],
  ["Real estate fund", 10, "€27.88", "+0.3%"],
  ["Cash", 8, "€1.00", "0.0%"],
] as const;

export default function Portfolio() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background p-8 text-foreground">
      <header className="flex items-end justify-between">
        <div className="grid gap-1">
          <h1 className="text-sm font-medium text-muted-foreground">Portfolio value</h1>
          <p className="text-4xl font-semibold tracking-tight">€54,120.36</p>
        </div>
        <p className="text-lg font-medium">+€612.10 (+1.14%) today</p>
      </header>
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Last 12 months</h2>
            </CardTitle>
            <CardDescription>Thousands of euros</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={config}
              className="h-64 w-full"
              role="img"
              aria-label="Line chart of portfolio value over 12 months, rising from 41 thousand to 54 thousand euros"
            >
              <LineChart data={series} accessibilityLayer={false}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} interval={1} />
                <YAxis tickLine={false} axisLine={false} width={32} domain={[35, 60]} />
                <Line
                  dataKey="value"
                  stroke="var(--color-value)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Holdings</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead className="w-1/3">Allocation</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Today</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {holdings.map(([asset, pct, price, change]) => (
                  <TableRow key={asset}>
                    <TableCell className="font-medium">{asset}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={pct} aria-label={`${asset} allocation`} />
                        <span className="w-9 text-right text-sm">{pct}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{price}</TableCell>
                    <TableCell className="text-right">{change}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
