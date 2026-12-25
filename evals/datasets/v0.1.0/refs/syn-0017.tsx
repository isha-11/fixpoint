import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const lines = [
  { item: "Brand workshop (2 days)", qty: 1, unit: 3200 },
  { item: "Logo and identity system", qty: 1, unit: 4800 },
  { item: "Website design, per template", qty: 4, unit: 950 },
  { item: "Copywriting, per page", qty: 6, unit: 180 },
];
const eur = (n: number) =>
  n.toLocaleString("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0);
const tax = subtotal * 0.23;

export default function Invoice() {
  return (
    <main className="min-h-screen bg-muted p-10 text-foreground">
      <article className="mx-auto grid max-w-3xl gap-8 rounded-xl border bg-card p-10 text-card-foreground">
        <header className="flex items-start justify-between">
          <div className="grid gap-1">
            <h1 className="text-2xl font-semibold">Invoice INV-2026-014</h1>
            <p className="text-sm text-muted-foreground">
              Issued 15 January 2026 · Due 14 February 2026
            </p>
          </div>
          <p className="text-lg font-semibold">Studio Halvorsen</p>
        </header>
        <div className="grid grid-cols-2 gap-8 text-sm">
          <address className="grid gap-1 not-italic">
            <span className="font-medium">From</span>
            <span>Studio Halvorsen</span>
            <span className="text-muted-foreground">Rua do Alecrim 12, 1200-017 Lisboa</span>
          </address>
          <address className="grid gap-1 not-italic">
            <span className="font-medium">Bill to</span>
            <span>Brightline Logistics Ltd</span>
            <span className="text-muted-foreground">4 Dock Road, Dublin D02 X285</span>
          </address>
        </div>
        <Separator />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Unit price</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((l) => (
              <TableRow key={l.item}>
                <TableCell>{l.item}</TableCell>
                <TableCell className="text-right">{l.qty}</TableCell>
                <TableCell className="text-right">{eur(l.unit)}</TableCell>
                <TableCell className="text-right">{eur(l.qty * l.unit)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3} className="text-right">
                Subtotal
              </TableCell>
              <TableCell className="text-right">{eur(subtotal)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell colSpan={3} className="text-right">
                VAT 23%
              </TableCell>
              <TableCell className="text-right">{eur(tax)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell colSpan={3} className="text-right font-semibold">
                Total due
              </TableCell>
              <TableCell className="text-right font-semibold">{eur(subtotal + tax)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </article>
    </main>
  );
}
