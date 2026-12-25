import { ArrowLeft, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const colours = [
  { id: "black", label: "Black", swatch: "bg-primary" },
  { id: "sand", label: "Sand", swatch: "bg-chart-4" },
  { id: "teal", label: "Teal", swatch: "bg-chart-2" },
];

export default function MobileProduct() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex items-center px-2 py-2">
        <Button variant="ghost" size="icon" aria-label="Back">
          <ArrowLeft />
        </Button>
      </header>
      <div className="mx-4 aspect-square rounded-2xl bg-muted" aria-hidden="true" />
      <main className="grid flex-1 content-start gap-3 px-5 py-4">
        <h1 className="text-2xl font-semibold">Halo wireless headphones</h1>
        <p className="flex items-center gap-1 text-sm">
          <Star className="size-4 fill-current" aria-hidden="true" />
          4.7 · 2,341 reviews
        </p>
        <p className="text-xl font-semibold">€149.00</p>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Colour: Black</legend>
          <RadioGroup defaultValue="black" className="flex gap-3">
            {colours.map((c) => (
              <Label key={c.id} htmlFor={c.id} className="flex items-center gap-2 text-sm">
                <RadioGroupItem value={c.id} id={c.id} aria-label={c.label} />
                <span className={`size-5 rounded-full border ${c.swatch}`} aria-hidden="true" />
              </Label>
            ))}
          </RadioGroup>
        </fieldset>
        <p className="text-sm text-muted-foreground">
          40-hour battery, adaptive noise cancelling and a fold-flat design that fits in a coat
          pocket.
        </p>
      </main>
      <div className="px-5 pb-6">
        <Button size="lg" className="w-full">
          Add to bag
        </Button>
      </div>
    </div>
  );
}
