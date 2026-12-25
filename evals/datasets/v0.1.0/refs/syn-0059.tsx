import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const metrics = [
  ["Open tickets", "142", "18 more than yesterday"],
  ["First response", "1h 12m", "Target: under 2 hours"],
  ["Satisfaction", "94%", "Based on 380 ratings"],
];
const tickets = [
  ["Can't reset my password", "Ana Silva", "High", "Open"],
  ["Invoice shows wrong VAT number", "Brightline Ltd", "Medium", "Pending"],
  ["Export to CSV times out", "Kestrel Labs", "Urgent", "Open"],
  ["How do I add a guest?", "Mei Lin", "Low", "Solved"],
  ["Webhook retries not firing", "Oakmere", "High", "Open"],
  ["Change billing email", "Rafael Costa", "Low", "Solved"],
] as const;
const prio = {
  Urgent: "destructive",
  High: "default",
  Medium: "secondary",
  Low: "outline",
} as const;

export default function Support() {
  return (
    <main className="grid min-h-screen content-start gap-6 bg-background p-10 text-foreground">
      <h1 className="text-2xl font-semibold">Support</h1>
      <div className="grid grid-cols-3 gap-4">
        {metrics.map(([label, value, note]) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-3xl">{value}</CardTitle>
              <CardDescription>{note}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
      <section aria-labelledby="recent" className="grid gap-2">
        <h2 id="recent" className="font-semibold">
          Recent tickets
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Subject</TableHead>
              <TableHead>Requester</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map(([subject, who, p, status]) => (
              <TableRow key={subject}>
                <TableCell className="font-medium">{subject}</TableCell>
                <TableCell>{who}</TableCell>
                <TableCell>
                  <Badge variant={prio[p]}>{p}</Badge>
                </TableCell>
                <TableCell>{status}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </main>
  );
}
