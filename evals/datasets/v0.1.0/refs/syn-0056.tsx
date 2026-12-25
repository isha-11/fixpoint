import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";

const metrics = [
  ["Total revenue", "€45,231.89", "+20.1% from last month"],
  ["Subscriptions", "+2,350", "+180.1% from last month"],
  ["Sales", "+12,234", "+19% from last month"],
  ["Active now", "573", "+201 since last hour"],
];
const revenue = [
  { month: "Jan", revenue: 18600 },
  { month: "Feb", revenue: 30500 },
  { month: "Mar", revenue: 23700 },
  { month: "Apr", revenue: 27300 },
  { month: "May", revenue: 20900 },
  { month: "Jun", revenue: 31400 },
  { month: "Jul", revenue: 35200 },
  { month: "Aug", revenue: 32800 },
  { month: "Sep", revenue: 38100 },
  { month: "Oct", revenue: 41000 },
  { month: "Nov", revenue: 39400 },
  { month: "Dec", revenue: 45200 },
];
const config = { revenue: { label: "Revenue", color: "var(--chart-1)" } } satisfies ChartConfig;
const sales = [
  ["Olivia Martin", "olivia@example.com", "+€1,999.00"],
  ["Jackson Lee", "jackson@example.com", "+€39.00"],
  ["Isabella Nguyen", "isabella@example.com", "+€299.00"],
  ["William Kim", "will@example.com", "+€99.00"],
  ["Sofia Davis", "sofia@example.com", "+€39.00"],
];

export default function Overview() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background p-8 text-foreground">
      <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
      <div className="grid grid-cols-4 gap-4">
        {metrics.map(([label, value, change]) => (
          <Card key={label} className="gap-2">
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-2xl">{value}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">{change}</CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-4">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>
              <h2>Revenue by month</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={config}
              className="h-72 w-full"
              role="img"
              aria-label="Bar chart of monthly revenue, rising from €18,600 in January to €45,200 in December"
            >
              <BarChart data={revenue} accessibilityLayer={false}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => `${v / 1000}k`}
                />
                <Bar
                  dataKey="revenue"
                  fill="var(--color-revenue)"
                  radius={4}
                  isAnimationActive={false}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>
              <h2>Recent sales</h2>
            </CardTitle>
            <CardDescription>You made 265 sales this month.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-5">
              {sales.map(([name, email, amount]) => (
                <li key={name} className="flex items-center gap-3">
                  <Avatar className="size-9">
                    <AvatarFallback className="text-foreground">
                      {name
                        .split(" ")
                        .map((p) => p[0])
                        .join("")}
                    </AvatarFallback>
                  </Avatar>
                  <span className="grid flex-1 text-sm">
                    <span className="font-medium">{name}</span>
                    <span className="text-muted-foreground">{email}</span>
                  </span>
                  <span className="font-medium">{amount}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
