import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export default function Product() {
  return (
    <main className="min-h-screen bg-background px-12 py-10 text-foreground">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-12">
        <div className="grid gap-4" aria-hidden="true">
          <div className="aspect-square rounded-xl bg-muted" />
          <div className="grid grid-cols-4 gap-4">
            <div className="aspect-square rounded-lg border-2 border-primary bg-muted" />
            <div className="aspect-square rounded-lg bg-muted" />
            <div className="aspect-square rounded-lg bg-muted" />
            <div className="aspect-square rounded-lg bg-muted" />
          </div>
        </div>
        <div className="grid content-start gap-5">
          <div className="grid gap-2">
            <h1 className="text-3xl font-semibold">Merino crew sweater</h1>
            <p className="flex items-center gap-2 text-sm">
              <span className="flex" role="img" aria-label="4 out of 5 stars">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star
                    key={i}
                    className={i <= 4 ? "size-4 fill-current" : "size-4"}
                    aria-hidden="true"
                  />
                ))}
              </span>
              <a href="#reviews" className="underline underline-offset-4">
                128 reviews
              </a>
            </p>
          </div>
          <p className="text-2xl font-semibold">€89.00</p>
          <p className="text-muted-foreground">
            Fine-gauge merino from a family mill in Portugal. Warm, breathable and machine washable
            on wool cycle.
          </p>
          <Separator />
          <div className="grid gap-2">
            <p id="size-label" className="text-sm font-medium">
              Size
            </p>
            <ToggleGroup
              type="single"
              variant="outline"
              defaultValue="m"
              aria-labelledby="size-label"
            >
              {["xs", "s", "m", "l", "xl"].map((s) => (
                <ToggleGroupItem key={s} value={s} className="w-14 uppercase">
                  {s}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex items-end gap-3">
            <div className="grid w-24 gap-2">
              <Label htmlFor="qty">Quantity</Label>
              <Input id="qty" type="number" min={1} defaultValue={1} />
            </div>
            <Button size="lg" className="flex-1">
              Add to cart
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
