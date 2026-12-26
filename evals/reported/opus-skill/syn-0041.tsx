import { ArrowRight, CircleCheck, Clock, Inbox, type LucideIcon, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const metrics: { label: string; value: string; icon: LucideIcon }[] = [
  { label: "Open requests", value: "24", icon: Inbox },
  { label: "Median reply", value: "1h 12m", icon: Clock },
  { label: "Resolved this week", value: "186", icon: CircleCheck },
  { label: "Active teammates", value: "9", icon: Users },
];

const requests: { title: string; team: string; status: string }[] = [
  { title: "Update billing address", team: "Finance", status: "In review" },
  { title: "Access to staging", team: "Engineering", status: "Waiting" },
  { title: "New laptop for Priya", team: "IT", status: "Approved" },
];

function AppPreview() {
  return (
    <section
      aria-labelledby="preview-title"
      className="w-full max-w-5xl rounded-t-xl border border-b-0 bg-card text-left shadow-xl"
    >
      <div aria-hidden="true" className="flex gap-1.5 border-b px-4 py-3">
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
      </div>
      <div className="p-4 sm:p-6">
        <h2 id="preview-title" className="text-lg font-semibold">
          Team overview
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon }) => (
            <li key={label} className="rounded-lg border p-4">
              <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                {label}
                <Icon aria-hidden="true" className="size-4 shrink-0" />
              </p>
              <p className="mt-1 text-2xl font-semibold">{value}</p>
            </li>
          ))}
        </ul>
        <Card className="mt-4 gap-3 py-4 shadow-none">
          <CardHeader className="px-4">
            <CardTitle>
              <h3>Latest requests</h3>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4">
            <ul className="divide-y">
              {requests.map((request) => (
                <li key={request.title} className="flex items-center justify-between gap-4 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{request.title}</span>
                    <span className="block text-muted-foreground">{request.team}</span>
                  </span>
                  <Badge variant="outline">{request.status}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

export default function LandingHero() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-12 bg-background px-4 pt-20 text-center text-foreground sm:px-6">
      <div className="flex max-w-3xl flex-col items-center gap-6">
        <Badge asChild variant="secondary" className="px-3 py-1">
          <a href="#changelog">
            New: approvals from your inbox
            <ArrowRight aria-hidden="true" />
          </a>
        </Badge>
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-6xl">
          Every team request, answered in one place
        </h1>
        <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
          Collect, route and resolve internal requests without the endless threads. Your team sees
          what is waiting, who owns it and what happens next.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <a href="#start">
              Start for free
              <ArrowRight aria-hidden="true" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#demo">Book a demo</a>
          </Button>
        </div>
      </div>
      <AppPreview />
    </main>
  );
}
