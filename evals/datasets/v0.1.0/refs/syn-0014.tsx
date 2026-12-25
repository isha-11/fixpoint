import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function MobilePayment() {
  return (
    <main className="flex min-h-screen flex-col gap-6 bg-background px-5 py-8 text-foreground">
      <header className="grid gap-1">
        <h1 className="text-xl font-semibold">Payment</h1>
        <p className="text-sm text-muted-foreground">Annual plan · billed today</p>
      </header>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="number">Card number</Label>
          <Input
            id="number"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="1234 1234 1234 1234"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="exp">Expiry</Label>
            <Input id="exp" autoComplete="cc-exp" placeholder="MM / YY" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cvc">Security code</Label>
            <Input id="cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cname">Name on card</Label>
          <Input id="cname" autoComplete="cc-name" />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="save" defaultChecked />
          <Label htmlFor="save" className="font-normal">
            Save this card for future payments
          </Label>
        </div>
      </div>
      <div className="mt-auto grid gap-3">
        <Button size="lg" className="w-full">
          Pay $96.00
        </Button>
        <p className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
          <Lock className="size-3" aria-hidden="true" />
          Payments are encrypted
        </p>
      </div>
    </main>
  );
}
