import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const days = Array.from({ length: 30 }, (_, i) => ({
  day: `${i + 1}`,
  orders: Math.round(120 + 40 * Math.sin(i / 3) + i * 3),
}));
const config = { orders: { label: "Orders", color: "var(--chart-2)" } } satisfies ChartConfig;
const products = [
  ["Ceramic mug, sand", 1284, "€17,976"],
  ["Canvas tote bag", 1102, "€26,448"],
  ["Linen notebook A5", 954, "€11,925"],
  ["Soy candle, cedar", 811, "€15,409"],
  ["Steel water bottle", 640, "€16,000"],
] as const;

export default function Sales() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background px-10 py-6 text-foreground">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Sales</h1>
        <p className="text-sm text-muted-foreground">17 December 2025 – 15 January 2026</p>
      </div>
      <Card className="gap-2 py-4">
        <CardHeader>
          <CardTitle>
            <h2>Orders per day</h2>
          </CardTitle>
          <CardDescription>3,912 orders in the last 30 days</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={config}
            className="h-52 w-full"
            role="img"
            aria-label="Area chart of daily orders over 30 days, rising from about 120 to about 210"
          >
            <AreaChart data={days} accessibilityLayer={false}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} interval={4} />
              <YAxis tickLine={false} axisLine={false} width={36} />
              <Area
                dataKey="orders"
                type="monotone"
                fill="var(--color-orders)"
                fillOpacity={0.3}
                stroke="var(--color-orders)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <section aria-labelledby="top" className="grid gap-2">
        <h2 id="top" className="font-semibold">
          Top products
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Units</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map(([name, units, rev]) => (
              <TableRow key={name}>
                <TableCell className="font-medium">{name}</TableCell>
                <TableCell className="text-right">{units.toLocaleString("en-US")}</TableCell>
                <TableCell className="text-right">{rev}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </main>
  );
}
