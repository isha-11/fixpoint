import * as UI from "@/components/ui/table";

const rows = [
  { id: "INV-001", status: "Paid", amount: "$250.00" },
  { id: "INV-002", status: "Pending", amount: "$150.00" },
];

export default function Invoices() {
  return (
    <main className="p-8">
      <UI.Table>
        <UI.TableCaption>Recent invoices</UI.TableCaption>
        <UI.TableHeader>
          <UI.TableRow>
            <UI.TableHead>Invoice</UI.TableHead>
            <UI.TableHead>Status</UI.TableHead>
            <UI.TableHead className="text-right">Amount</UI.TableHead>
          </UI.TableRow>
        </UI.TableHeader>
        <UI.TableBody>
          {rows.map((r) => (
            <UI.TableRow key={r.id}>
              <UI.TableCell>{r.id}</UI.TableCell>
              <UI.TableCell>{r.status}</UI.TableCell>
              <UI.TableCell className="text-right">{r.amount}</UI.TableCell>
            </UI.TableRow>
          ))}
        </UI.TableBody>
      </UI.Table>
    </main>
  );
}
