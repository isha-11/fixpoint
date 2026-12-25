import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const tickets = [
  { id: "early", name: "Early bird", price: "€149", note: "Until 31 January" },
  { id: "standard", name: "Standard", price: "€229", note: "Two days, all talks" },
  { id: "workshop", name: "Standard + workshop", price: "€349", note: "Includes one workshop" },
];

export default function Register() {
  return (
    <main className="min-h-screen bg-background px-12 py-10 text-foreground">
      <div className="mx-auto grid max-w-4xl gap-8">
        <header className="grid gap-2">
          <p className="text-sm font-medium text-muted-foreground">Lisbon · 12–13 March</p>
          <h1 className="text-3xl font-semibold tracking-tight">Register for UI Systems Summit</h1>
        </header>
        <fieldset>
          <legend className="mb-3 text-sm font-medium">Ticket</legend>
          <RadioGroup defaultValue="standard" className="grid grid-cols-3 gap-4">
            {tickets.map((t) => (
              <Label
                key={t.id}
                htmlFor={t.id}
                className="grid gap-2 rounded-xl border p-5 font-normal has-data-[state=checked]:border-primary"
              >
                <span className="flex items-center justify-between">
                  <span className="font-medium">{t.name}</span>
                  <RadioGroupItem value={t.id} id={t.id} />
                </span>
                <span className="text-2xl font-semibold">{t.price}</span>
                <span className="text-sm text-muted-foreground">{t.note}</span>
              </Label>
            ))}
          </RadioGroup>
        </fieldset>
        <div className="grid grid-cols-3 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="attendee">Attendee name</Label>
            <Input id="attendee" autoComplete="name" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="qty">Quantity</Label>
            <Input id="qty" type="number" min={1} max={10} defaultValue={1} />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border p-5">
          <p>
            Total <span className="ml-2 text-xl font-semibold">€229</span>
          </p>
          <Button size="lg">Register</Button>
        </div>
      </div>
    </main>
  );
}
