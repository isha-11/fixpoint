import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const items = [
  { name: "Ceramic mug, sand", qty: 2, price: 28 },
  { name: "Linen notebook A5", qty: 1, price: 12.5 },
  { name: "Soy candle, cedar", qty: 1, price: 19 },
];
const eur = (n: number) => `€${n.toFixed(2)}`;

export default function OrderDetails() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center gap-2 border-b px-2 py-2">
        <Button variant="ghost" size="icon" aria-label="Back to orders">
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold">Order #10482</h1>
        <Badge variant="secondary" className="ml-auto mr-3">
          Shipped
        </Badge>
      </header>
      <main className="grid gap-5 px-5 py-5">
        <section aria-labelledby="items" className="grid gap-3">
          <h2 id="items" className="font-semibold">
            Items
          </h2>
          {items.map((i) => (
            <div key={i.name} className="flex justify-between text-sm">
              <span>
                {i.name} <span className="text-muted-foreground">× {i.qty}</span>
              </span>
              <span>{eur(i.qty * i.price)}</span>
            </div>
          ))}
        </section>
        <Separator />
        <section aria-labelledby="addr" className="grid gap-1 text-sm">
          <h2 id="addr" className="mb-1 text-base font-semibold">
            Delivery address
          </h2>
          <p>Ana Silva</p>
          <p>Rua das Flores 41, 2º Esq.</p>
          <p>1200-195 Lisboa, Portugal</p>
        </section>
        <Separator />
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd>€87.50</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Shipping</dt>
            <dd>€4.90</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">VAT included</dt>
            <dd>€17.28</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>Total</dt>
            <dd>€92.40</dd>
          </div>
        </dl>
        <Button variant="outline" className="w-full">
          Track package
        </Button>
      </main>
    </div>
  );
}
