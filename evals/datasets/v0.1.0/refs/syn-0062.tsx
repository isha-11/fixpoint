import { Home, Package, Search, Settings, ShoppingCart, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const nav = [
  { icon: Home, label: "Dashboard" },
  { icon: ShoppingCart, label: "Orders" },
  { icon: Package, label: "Products" },
  { icon: Users, label: "Customers" },
  { icon: Settings, label: "Settings" },
];
const orders = [
  ["#3210", "Olivia Martin", "Shipped", "€42.25"],
  ["#3209", "Ava Johnson", "Processing", "€74.99"],
  ["#3208", "Michael Brown", "Shipped", "€64.75"],
  ["#3207", "Lisa Anderson", "Cancelled", "€34.50"],
  ["#3206", "Samantha Green", "Shipped", "€89.99"],
] as const;

export default function StoreAdmin() {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <nav aria-label="Main" className="w-56 border-r bg-sidebar p-4 text-sidebar-foreground">
        <p className="mb-6 px-2 font-semibold">Acme Store</p>
        <ul className="grid gap-1">
          {nav.map((n, i) => (
            <li key={n.label}>
              <a
                href={`/${n.label.toLowerCase()}`}
                aria-current={i === 0 ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-2 text-sm",
                  i === 0 && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                )}
              >
                <n.icon className="size-4" aria-hidden="true" />
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b px-6 py-3">
          <InputGroup className="max-w-sm">
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput aria-label="Search" placeholder="Search orders, products…" />
          </InputGroup>
          <Avatar>
            <AvatarFallback className="text-foreground">JD</AvatarFallback>
          </Avatar>
        </header>
        <main className="grid content-start gap-6 p-6">
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <div className="grid grid-cols-3 gap-4">
            {[
              ["Revenue today", "€2,431"],
              ["Orders today", "38"],
              ["Conversion", "3.2%"],
            ].map(([l, v]) => (
              <Card key={l}>
                <CardHeader>
                  <CardDescription>{l}</CardDescription>
                  <CardTitle className="text-3xl">{v}</CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
          <section aria-labelledby="ro" className="grid gap-2">
            <h2 id="ro" className="font-semibold">
              Recent orders
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map(([id, c, s, t]) => (
                  <TableRow key={id}>
                    <TableCell className="font-medium">{id}</TableCell>
                    <TableCell>{c}</TableCell>
                    <TableCell>
                      <Badge variant={s === "Cancelled" ? "outline" : "secondary"}>{s}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{t}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </main>
      </div>
    </div>
  );
}
