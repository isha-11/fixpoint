import { ArrowUpRight, DollarSign, Package, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const stats = [
  { label: "Revenue", value: "$45,231.89", delta: "+20.1%", icon: DollarSign },
  { label: "Customers", value: "2,350", delta: "+180", icon: Users },
  { label: "Orders", value: "12,234", delta: "+19%", icon: Package },
];

const orders = [
  { id: "ORD-1042", name: "Olivia Martin", status: "Paid", amount: "$1,999.00" },
  { id: "ORD-1041", name: "Jackson Lee", status: "Pending", amount: "$39.00" },
  { id: "ORD-1040", name: "Isabella Nguyen", status: "Paid", amount: "$299.00" },
  { id: "ORD-1039", name: "William Kim", status: "Refunded", amount: "$99.00" },
  { id: "ORD-1038", name: "Sofia Davis", status: "Paid", amount: "$39.00" },
];

export default function OrdersDashboard() {
  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium">{s.label}</CardTitle>
              <s.icon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s.value}</div>
              <p className="text-xs text-muted-foreground">{s.delta} from last month</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent orders</CardTitle>
          <Button size="sm" variant="outline">
            View all <ArrowUpRight />
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="flex items-center gap-2">
                    <Avatar className="size-7">
                      <AvatarFallback>
                        {o.name
                          .split(" ")
                          .map((p) => p[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    {o.name}
                  </TableCell>
                  <TableCell>{o.id}</TableCell>
                  <TableCell>
                    <Badge variant={o.status === "Paid" ? "default" : "secondary"}>
                      {o.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{o.amount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="mt-4 grid gap-2">
            <div className="flex justify-between text-sm">
              <span>Monthly target</span>
              <span className="text-muted-foreground">68%</span>
            </div>
            <Progress value={68} aria-label="Monthly target" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
