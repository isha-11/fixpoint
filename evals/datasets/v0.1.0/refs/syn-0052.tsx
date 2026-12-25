import { Calendar, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const day1 = [
  ["09:00", "Registration and coffee", ""],
  ["09:45", "Opening keynote: Systems that scale people", "Amara Okafor"],
  ["10:45", "Tokens all the way down", "Jonas Weber"],
  ["11:30", "Accessible by default, not by audit", "Priya Nair"],
  ["12:15", "Lunch", ""],
  ["13:30", "Shipping a design system to 40 teams", "Kenji Sato"],
];

export default function Conference() {
  return (
    <main className="min-h-screen bg-background px-12 py-12 text-foreground">
      <div className="mx-auto grid max-w-5xl grid-cols-5 gap-12">
        <header className="col-span-2 grid content-start gap-5">
          <h1 className="text-5xl font-semibold tracking-tight">UI Systems Summit 2026</h1>
          <p className="flex items-center gap-2">
            <Calendar className="size-4" aria-hidden="true" />
            12–13 March 2026
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-4" aria-hidden="true" />
            LX Factory, Lisbon
          </p>
          <div>
            <Button size="lg">Register now</Button>
          </div>
        </header>
        <section aria-labelledby="day1" className="col-span-3 grid content-start gap-4">
          <h2 id="day1" className="text-xl font-semibold">
            Day 1 · Thursday 12 March
          </h2>
          <ol className="grid gap-3">
            {day1.map(([time, title, speaker], i) => (
              <li key={time} className="grid gap-3">
                {i > 0 && <Separator />}
                <div className="flex gap-6">
                  <span className="w-14 font-mono text-sm">{time}</span>
                  <span className="grid">
                    <span className="font-medium">{title}</span>
                    {speaker && <span className="text-sm text-muted-foreground">{speaker}</span>}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
