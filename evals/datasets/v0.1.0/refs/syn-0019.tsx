import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const products = [
  { sku: "TB-001", name: "Canvas tote bag", cat: "Bags", stock: 182, cap: 250 },
  { sku: "MG-014", name: "Ceramic mug, sand", cat: "Kitchen", stock: 12, cap: 200 },
  { sku: "NB-220", name: "Linen notebook A5", cat: "Stationery", stock: 96, cap: 150 },
  { sku: "CN-031", name: "Soy candle, cedar", cat: "Home", stock: 7, cap: 120 },
  { sku: "TS-108", name: "Organic tee, black M", cat: "Apparel", stock: 64, cap: 100 },
  { sku: "BT-410", name: "Steel water bottle", cat: "Kitchen", stock: 140, cap: 160 },
  { sku: "PS-002", name: "Risograph print", cat: "Prints", stock: 23, cap: 50 },
];

export default function Inventory() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-semibold">Inventory</h1>
          <span className="text-sm text-muted-foreground">524 units across 7 products</span>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>SKU</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="w-1/3">Stock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => {
              const low = p.stock / p.cap < 0.15;
              return (
                <TableRow key={p.sku}>
                  <TableCell className="font-mono text-sm">{p.sku}</TableCell>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {p.name}
                      {low && <Badge variant="destructive">Low stock</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>{p.cat}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Progress
                        value={(p.stock / p.cap) * 100}
                        aria-label={`${p.name} stock level`}
                        className="flex-1"
                      />
                      <span className="w-16 text-right text-sm">{p.stock} units</span>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
