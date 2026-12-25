import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const fields = [
  { id: "name", label: "Full name", auto: "name" },
  { id: "phone", label: "Phone", auto: "tel", type: "tel" },
  { id: "street", label: "Street and number", auto: "address-line1" },
  { id: "apt", label: "Apartment, floor (optional)", auto: "address-line2" },
  { id: "city", label: "City", auto: "address-level2" },
  { id: "postcode", label: "Postcode", auto: "postal-code" },
];

export default function MobileAddress() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex items-center gap-2 border-b px-2 py-2">
        <Button variant="ghost" size="icon" aria-label="Back">
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold">Delivery address</h1>
      </header>
      <main className="grid flex-1 content-start gap-4 px-5 py-5">
        {fields.map((f) => (
          <div key={f.id} className="grid gap-2">
            <Label htmlFor={f.id}>{f.label}</Label>
            <Input id={f.id} type={f.type ?? "text"} autoComplete={f.auto} />
          </div>
        ))}
      </main>
      <footer className="sticky bottom-0 border-t bg-background px-5 py-4">
        <Button size="lg" className="w-full">
          Save address
        </Button>
      </footer>
    </div>
  );
}
