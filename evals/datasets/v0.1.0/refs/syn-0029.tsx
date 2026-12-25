import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const recent = [
  { name: "Pingo Doce", date: "Today", amount: -46.3 },
  { name: "Salary: Brightline", date: "Yesterday", amount: 2850 },
  { name: "CP Comboios", date: "Yesterday", amount: -12.85 },
  { name: "Ana Silva", date: "13 Jan", amount: 25 },
  { name: "Galp", date: "12 Jan", amount: -61.4 },
  { name: "StreamBox", date: "11 Jan", amount: -9.99 },
];
const fmt = (n: number) =>
  `${n > 0 ? "+" : "−"}€${Math.abs(n).toLocaleString("en-IE", { minimumFractionDigits: 2 })}`;

export default function BankHome() {
  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground">
      <p className="text-sm text-muted-foreground">Good morning, Ana</p>
      <h1 className="sr-only">Account overview</h1>
      <Card className="mt-4 bg-primary text-primary-foreground">
        <CardContent className="grid gap-1">
          <p className="text-sm">Current account balance</p>
          <p className="text-4xl font-semibold tracking-tight">€4,218.36</p>
          <p className="text-sm">PT50 •••• •••• 2231</p>
        </CardContent>
      </Card>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button size="lg">
          <ArrowUpRight aria-hidden="true" />
          Send
        </Button>
        <Button size="lg" variant="outline">
          <ArrowDownLeft aria-hidden="true" />
          Request
        </Button>
      </div>
      <h2 className="mt-8 mb-2 font-semibold">Recent transactions</h2>
      <ul className="divide-y">
        {recent.map((r) => (
          <li key={r.name} className="flex items-center justify-between py-3">
            <span className="grid">
              <span className="font-medium">{r.name}</span>
              <span className="text-sm text-muted-foreground">{r.date}</span>
            </span>
            <span className={r.amount > 0 ? "font-semibold" : ""}>{fmt(r.amount)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
