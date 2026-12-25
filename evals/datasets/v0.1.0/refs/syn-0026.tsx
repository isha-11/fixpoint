import { CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const services = [
  { name: "Web app", status: "Operational", uptime: "99.99%", ms: 142 },
  { name: "Public API", status: "Operational", uptime: "99.97%", ms: 88 },
  { name: "Webhooks", status: "Degraded", uptime: "99.81%", ms: 610 },
  { name: "Search", status: "Operational", uptime: "99.95%", ms: 205 },
  { name: "File storage", status: "Operational", uptime: "100.00%", ms: 64 },
  { name: "Email delivery", status: "Operational", uptime: "99.93%", ms: 330 },
];

export default function Status() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-4xl gap-6">
        <h1 className="text-2xl font-semibold">System status</h1>
        <Alert>
          <CheckCircle2 aria-hidden="true" />
          <AlertTitle>Most systems operational</AlertTitle>
          <AlertDescription>
            Webhook delivery is slower than usual. We are investigating. Last checked 10:30 UTC.
          </AlertDescription>
        </Alert>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">90-day uptime</TableHead>
              <TableHead className="text-right">Response time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.map((s) => (
              <TableRow key={s.name}>
                <TableCell className="font-medium">{s.name}</TableCell>
                <TableCell>
                  <Badge variant={s.status === "Operational" ? "secondary" : "outline"}>
                    {s.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">{s.uptime}</TableCell>
                <TableCell className="text-right">{s.ms} ms</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
