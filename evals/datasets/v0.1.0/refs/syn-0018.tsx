import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const plans = ["Starter", "Team", "Enterprise"] as const;
const features: [string, boolean, boolean, boolean][] = [
  ["Unlimited projects", true, true, true],
  ["Shared workspaces", false, true, true],
  ["Version history", true, true, true],
  ["Guest access", false, true, true],
  ["Single sign-on", false, false, true],
  ["Audit log", false, false, true],
  ["Priority support", false, true, true],
  ["Uptime SLA", false, false, true],
];

function Mark({ on }: { on: boolean }) {
  return on ? (
    <Check className="mx-auto size-4" aria-label="Included" />
  ) : (
    <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Not included" />
  );
}

export default function Compare() {
  return (
    <main className="min-h-screen bg-background px-12 py-10 text-foreground">
      <div className="mx-auto grid max-w-4xl gap-6">
        <h1 className="text-center text-3xl font-semibold tracking-tight">Compare plans</h1>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-2/5">Feature</TableHead>
              {plans.map((p) => (
                <TableHead key={p} className="text-center">
                  {p}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {features.map(([name, ...on]) => (
              <TableRow key={name}>
                <TableCell>{name}</TableCell>
                {on.map((v, i) => (
                  <TableCell key={plans[i]} className="text-center">
                    <Mark on={v} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            <TableRow className="hover:bg-transparent">
              <TableCell />
              {plans.map((p) => (
                <TableCell key={p} className="text-center">
                  <Button variant={p === "Team" ? "default" : "outline"} aria-label={`Choose ${p}`}>
                    Choose
                  </Button>
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
