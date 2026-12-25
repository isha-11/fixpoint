import type { LucideIcon } from "lucide-react";
import { Coffee, Fuel, ShoppingBag, Train, Tv, Utensils } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const groups: {
  date: string;
  rows: { icon: LucideIcon; name: string; cat: string; amount: number }[];
}[] = [
  {
    date: "Today",
    rows: [
      { icon: Coffee, name: "Fábrica Coffee", cat: "Eating out", amount: -4.2 },
      { icon: Train, name: "CP Comboios", cat: "Transport", amount: -12.85 },
    ],
  },
  {
    date: "Yesterday",
    rows: [
      { icon: ShoppingBag, name: "Pingo Doce", cat: "Groceries", amount: -46.3 },
      { icon: Utensils, name: "Taberna Sal", cat: "Eating out", amount: -38.0 },
      { icon: Tv, name: "Refund: StreamBox", cat: "Subscriptions", amount: 9.99 },
    ],
  },
  {
    date: "Monday, 12 January",
    rows: [
      { icon: Fuel, name: "Galp", cat: "Car", amount: -61.4 },
      { icon: ShoppingBag, name: "Salary: Brightline", cat: "Income", amount: 2850.0 },
    ],
  },
];

const fmt = (n: number) =>
  `${n > 0 ? "+" : "−"}€${Math.abs(n).toLocaleString("en-IE", { minimumFractionDigits: 2 })}`;

export default function Transactions() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Transactions</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6">
          {groups.map((g, i) => (
            <section key={g.date} aria-labelledby={`day-${i}`} className="grid gap-3">
              <h2 id={`day-${i}`} className="text-sm font-medium text-muted-foreground">
                {g.date}
              </h2>
              <ul className="grid gap-3">
                {g.rows.map((r) => (
                  <li key={r.name} className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-full bg-secondary">
                      <r.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="grid flex-1">
                      <span className="font-medium">{r.name}</span>
                      <span className="text-sm text-muted-foreground">{r.cat}</span>
                    </span>
                    <span className={r.amount > 0 ? "font-medium" : ""}>{fmt(r.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
