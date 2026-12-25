import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";

const items = [
  { name: "Canvas tote bag", qty: 1, price: "€24.00" },
  { name: "Ceramic mug", qty: 2, price: "€28.00" },
  { name: "Linen notebook", qty: 1, price: "€12.50" },
];

export default function Shipping() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <h1 className="mb-6 text-2xl font-semibold">Shipping</h1>
      <div className="grid grid-cols-3 gap-8">
        <section className="col-span-2 grid content-start gap-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 grid gap-2">
              <Label htmlFor="fullname">Full name</Label>
              <Input id="fullname" autoComplete="name" defaultValue="Ana Silva" />
            </div>
            <div className="col-span-2 grid gap-2">
              <Label htmlFor="street">Street address</Label>
              <Input id="street" autoComplete="street-address" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" autoComplete="address-level2" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="postcode">Postcode</Label>
              <Input id="postcode" autoComplete="postal-code" />
            </div>
            <div className="col-span-2 grid gap-2">
              <Label htmlFor="country">Country</Label>
              <NativeSelect id="country" defaultValue="pt" className="w-full">
                <NativeSelectOption value="pt">Portugal</NativeSelectOption>
                <NativeSelectOption value="es">Spain</NativeSelectOption>
                <NativeSelectOption value="fr">France</NativeSelectOption>
              </NativeSelect>
            </div>
          </div>
          <fieldset className="grid gap-3">
            <legend className="mb-3 text-sm font-medium">Delivery</legend>
            <RadioGroup defaultValue="standard" className="grid grid-cols-2 gap-4">
              <Label
                htmlFor="standard"
                className="flex items-start gap-3 rounded-lg border p-4 font-normal"
              >
                <RadioGroupItem value="standard" id="standard" />
                <span className="grid gap-1">
                  <span className="font-medium">Standard</span>
                  <span className="text-muted-foreground">3–5 business days · Free</span>
                </span>
              </Label>
              <Label
                htmlFor="express"
                className="flex items-start gap-3 rounded-lg border p-4 font-normal"
              >
                <RadioGroupItem value="express" id="express" />
                <span className="grid gap-1">
                  <span className="font-medium">Express</span>
                  <span className="text-muted-foreground">Next business day · €9.00</span>
                </span>
              </Label>
            </RadioGroup>
          </fieldset>
        </section>
        <Card className="self-start">
          <CardHeader>
            <CardTitle>
              <h2>Order summary</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {items.map((i) => (
              <div key={i.name} className="flex justify-between">
                <span>
                  {i.name} × {i.qty}
                </span>
                <span>{i.price}</span>
              </div>
            ))}
            <Separator />
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>€64.50</span>
            </div>
          </CardContent>
          <CardFooter>
            <Button className="w-full">Continue to payment</Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
