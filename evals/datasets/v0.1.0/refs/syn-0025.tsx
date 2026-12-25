import { MapPin, Users } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const appointments = [
  { time: "09:00", title: "Design review", place: "Room 3B", people: 5 },
  { time: "11:30", title: "1:1 with Jonas", place: "Video call", people: 2 },
  { time: "13:00", title: "Lunch with the Lisbon team", place: "Taberna Sal", people: 8 },
  { time: "15:30", title: "Quarterly planning", place: "Main hall", people: 14 },
  { time: "17:00", title: "Interview: frontend engineer", place: "Video call", people: 3 },
];

export default function Schedule() {
  const day = new Date(2026, 0, 15);
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <h1 className="mb-6 text-2xl font-semibold">Schedule</h1>
      <div className="flex items-start gap-8">
        <Calendar mode="single" selected={day} defaultMonth={day} className="rounded-lg border" />
        <Card className="flex-1">
          <CardHeader>
            <CardTitle>
              <h2>Thursday, 15 January</h2>
            </CardTitle>
            <CardDescription>5 appointments</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3">
              {appointments.map((a) => (
                <li key={a.time} className="flex gap-4 rounded-lg border p-3">
                  <span className="w-12 font-mono text-sm font-medium">{a.time}</span>
                  <div className="grid flex-1 gap-1">
                    <span className="font-medium">{a.title}</span>
                    <span className="flex gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3" aria-hidden="true" />
                        {a.place}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3" aria-hidden="true" />
                        {a.people} people
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
