import { MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

const hours = [
  ["Tuesday – Thursday", "18:00 – 22:30"],
  ["Friday – Saturday", "18:00 – 23:30"],
  ["Sunday", "12:00 – 16:00"],
];

export default function Reservation() {
  return (
    <main className="min-h-screen bg-background px-12 py-10 text-foreground">
      <div className="mx-auto grid max-w-5xl grid-cols-5 gap-10">
        <section className="col-span-3 grid content-start gap-5">
          <h1 className="text-3xl font-semibold tracking-tight">Book a table</h1>
          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="date">Date</Label>
              <Input id="date" type="date" defaultValue="2026-01-23" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="time">Time</Label>
              <Select defaultValue="1930">
                <SelectTrigger id="time" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1830">18:30</SelectItem>
                  <SelectItem value="1930">19:30</SelectItem>
                  <SelectItem value="2030">20:30</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="party">Party size</Label>
              <NativeSelect id="party" defaultValue="2" className="w-full">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <NativeSelectOption key={n} value={n}>
                    {n} {n === 1 ? "guest" : "guests"}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" autoComplete="name" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" autoComplete="tel" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="requests">Special requests</Label>
            <Textarea id="requests" rows={3} placeholder="Allergies, high chair, occasion…" />
          </div>
          <div>
            <Button size="lg">Request booking</Button>
          </div>
        </section>
        <Card className="col-span-2 self-start">
          <CardHeader>
            <CardTitle>
              <h2>Osteria Lume</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm">
            <p className="flex gap-2">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              Rua das Flores 41, 1200-195 Lisboa
            </p>
            <p className="flex gap-2">
              <Phone className="size-4 shrink-0" aria-hidden="true" />
              +351 21 000 0000
            </p>
            <Separator />
            <h3 className="font-medium">Opening hours</h3>
            <dl className="grid gap-2">
              {hours.map(([d, h]) => (
                <div key={d} className="flex justify-between">
                  <dt className="text-muted-foreground">{d}</dt>
                  <dd>{h}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
