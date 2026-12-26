import { useState } from "react";
import { ChevronDown, Gauge, Plus, Rows3 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type Status = "Up" | "Down";
type StatusFilter = "All" | Status;

interface Monitor {
  name: string;
  status: Status;
  checks: number;
}

interface StatusEvent {
  monitor: string;
  status: Status;
  time: string;
  message: string;
}

const BAR_COUNT = 18;

const monitors: Monitor[] = [
  { name: "Checkout API", status: "Up", checks: 5 },
  { name: "Customer portal", status: "Up", checks: 5 },
  { name: "Image CDN", status: "Up", checks: 5 },
  { name: "Payments gateway", status: "Down", checks: 4 },
  { name: "Public website", status: "Up", checks: 5 },
  { name: "Search service", status: "Up", checks: 5 },
  { name: "Status page", status: "Down", checks: 5 },
];

const initialEvents: StatusEvent[] = [
  { monitor: "Image CDN", status: "Up", time: "2026-12-08 12:48:59", message: "200 - OK" },
  { monitor: "Search service", status: "Up", time: "2026-12-08 12:48:58", message: "200 - OK" },
  { monitor: "Payments gateway", status: "Down", time: "2026-12-08 12:48:57", message: "timeout of 16000ms exceeded" },
  { monitor: "Status page", status: "Down", time: "2026-12-08 12:48:57", message: "Request failed with status code 401" },
  { monitor: "Customer portal", status: "Up", time: "2026-12-08 12:48:56", message: "200 - OK" },
  { monitor: "Checkout API", status: "Up", time: "2026-12-08 12:48:55", message: "200 - OK" },
  { monitor: "Public website", status: "Up", time: "2026-12-08 12:48:54", message: "200 - OK" },
];

const stats: { label: string; value: number; className: string }[] = [
  { label: "Up", value: 5, className: "text-chart-2" },
  { label: "Down", value: 2, className: "text-destructive" },
  { label: "Maintenance", value: 0, className: "text-muted-foreground" },
  { label: "Unknown", value: 0, className: "text-muted-foreground" },
  { label: "Pause", value: 0, className: "text-muted-foreground" },
];

const statusFill: Record<Status, string> = {
  Up: "bg-chart-2 text-foreground",
  Down: "bg-destructive text-primary-foreground",
};

const slug = (name: string) => name.toLowerCase().replaceAll(" ", "-");

function MonitorRow({
  monitor,
  selected,
  onSelectedChange,
  selecting,
}: {
  monitor: Monitor;
  selected: boolean;
  selecting: boolean;
  onSelectedChange: (selected: boolean) => void;
}) {
  const up = monitor.status === "Up";
  return (
    <li className="flex items-center gap-2">
      {selecting && (
        <Checkbox
          aria-label={`Select ${monitor.name}`}
          checked={selected}
          onCheckedChange={(value) => onSelectedChange(value === true)}
        />
      )}
      <a
        href={`#${slug(monitor.name)}`}
        className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-md px-1 hover:bg-accent"
      >
        <Badge className={cn("w-16 font-bold", statusFill[monitor.status])}>
          {up ? "100%" : "0%"}
        </Badge>
        <span className="min-w-0 flex-1 truncate" title={monitor.name}>
          {monitor.name}
        </span>
        <span className="sr-only">
          {monitor.status}, last {monitor.checks} checks
        </span>
        <span aria-hidden="true" className="flex shrink-0 gap-1">
          {Array.from({ length: BAR_COUNT }, (_, index) => (
            <span
              key={index}
              className={cn(
                "h-4 w-1 rounded-full",
                index < BAR_COUNT - monitor.checks
                  ? "bg-muted"
                  : up
                    ? "bg-chart-2"
                    : "bg-destructive",
              )}
            />
          ))}
        </span>
      </a>
    </li>
  );
}

export default function UptimeDashboard() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("All");
  const [selected, setSelected] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [events, setEvents] = useState(initialEvents);

  const visible = monitors.filter(
    (monitor) =>
      monitor.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (status === "All" || monitor.status === status),
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-6">
        <a href="#home" className="flex items-center gap-2 text-2xl font-bold">
          <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-muted">
            <span className="size-6 rounded-full bg-chart-2" />
          </span>
          Uptime Kuma
        </a>
        <nav aria-label="Main" className="flex items-center gap-2">
          <Button asChild variant="ghost" className="text-base font-normal">
            <a href="#status-pages">
              <Rows3 aria-hidden="true" />
              Status Pages
            </a>
          </Button>
          <Button
            asChild
            size="lg"
            className="rounded-full bg-chart-2 px-4 text-base font-normal text-foreground hover:bg-chart-2/90"
          >
            <a href="#dashboard" aria-current="page">
              <Gauge aria-hidden="true" />
              Dashboard
            </a>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="lg" className="rounded-full px-3" aria-label="Account menu">
                <Avatar size="sm">
                  <AvatarFallback className="bg-chart-2 text-foreground">D</AvatarFallback>
                </Avatar>
                <ChevronDown aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Settings</DropdownMenuItem>
              <DropdownMenuItem>Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </header>

      <main className="grid gap-3 p-3 pt-4 lg:grid-cols-3">
        <section aria-label="Monitors" className="flex min-w-0 flex-col gap-4">
          <Button
            asChild
            size="lg"
            className="self-start rounded-full bg-chart-2 px-5 text-base font-normal text-foreground hover:bg-chart-2/90"
          >
            <a href="#add-monitor">
              <Plus aria-hidden="true" />
              Add New Monitor
            </a>
          </Button>
          <Card className="flex-1 gap-0 border-0 py-0 shadow-xl lg:min-h-160">
            <div className="flex items-center gap-2 border-b px-4 py-2.5">
              <Checkbox
                aria-label="Select monitors"
                checked={selecting}
                onCheckedChange={(value) => {
                  setSelecting(value === true);
                  setSelected([]);
                }}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="rounded-full font-normal">
                    Status
                    <ChevronDown aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {(["All", "Up", "Down"] as const).map((option) => (
                    <DropdownMenuItem key={option} onSelect={() => setStatus(option)}>
                      {option}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="rounded-full font-normal">
                    Tags
                    <ChevronDown aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem disabled>No tags yet</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Input
                type="search"
                aria-label="Search monitors"
                placeholder="Search..."
                className="min-w-0 flex-1 rounded-full"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            {visible.length > 0 ? (
              <ul className="px-3 py-2.5">
                {visible.map((monitor) => (
                  <MonitorRow
                    key={monitor.name}
                    monitor={monitor}
                    selecting={selecting}
                    selected={selected.includes(monitor.name)}
                    onSelectedChange={(value) =>
                      setSelected((current) =>
                        value
                          ? [...current, monitor.name]
                          : current.filter((name) => name !== monitor.name),
                      )
                    }
                  />
                ))}
              </ul>
            ) : (
              <p role="status" className="p-6 text-center text-muted-foreground">
                No monitors match these filters.
              </p>
            )}
          </Card>
        </section>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <h1 className="text-3xl font-medium">Quick Stats</h1>
          <Card className="border-0 py-6 shadow-xl">
            <dl className="grid grid-cols-2 gap-4 px-4 text-center sm:grid-cols-5">
              {stats.map((stat) => (
                <div key={stat.label} className="min-w-0">
                  <dt className="text-xl font-medium xl:text-2xl">{stat.label}</dt>
                  <dd className={cn("mt-2 text-3xl font-bold", stat.className)}>{stat.value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card className="gap-3 border-0 px-5 py-5 shadow-xl">
            <h2 className="sr-only">Recent events</h2>
            <Button
              variant="outline"
              size="sm"
              className="self-end rounded-full border-destructive px-5 font-normal text-destructive hover:text-destructive"
              disabled={events.length === 0}
              onClick={() => setEvents([])}
            >
              Clear All Events
            </Button>
            {events.length > 0 ? (
              <Table>
                <TableHeader className="[&_tr]:border-0">
                  <TableRow>
                    <TableHead className="font-bold">Name</TableHead>
                    <TableHead className="font-bold">Status</TableHead>
                    <TableHead className="font-bold">DateTime</TableHead>
                    <TableHead className="font-bold">Message</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <TableRow key={event.monitor} className="border-0">
                      <TableCell>
                        <a href={`#${slug(event.monitor)}`} className="underline">
                          {event.monitor}
                        </a>
                      </TableCell>
                      <TableCell>
                        <Badge className={cn("w-16 font-bold", statusFill[event.status])}>
                          {event.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{event.time}</TableCell>
                      <TableCell>{event.message}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p role="status" className="py-6 text-center text-muted-foreground">
                No events yet.
              </p>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
