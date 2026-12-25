import { GitBranch, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const deploys = [
  ["Fix webhook retry backoff", "main", "Jonas Weber", "Failed", "1m 12s", "4 min ago"],
  ["Faster search indexing", "main", "Jonas Weber", "Ready", "2m 41s", "38 min ago"],
  ["Checkout copy tweaks", "checkout-v2", "Priya Nair", "Ready", "2m 03s", "2 hours ago"],
  ["Bump React to 19.2", "deps/react", "Kenji Sato", "Canceled", "0m 19s", "3 hours ago"],
  ["New hero illustration", "main", "Lucía Romero", "Ready", "2m 37s", "Yesterday"],
] as const;
const variant = { Failed: "destructive", Ready: "secondary", Canceled: "outline" } as const;

export default function Deployments() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-6xl gap-6">
        <h1 className="text-2xl font-semibold">Deployments · fieldnote-web</h1>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Commit</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Author</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Duration</TableHead>
              <TableHead className="text-right">Age</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deploys.map(([msg, branch, who, status, dur, age], i) => (
              <TableRow key={msg}>
                <TableCell className="font-medium">{msg}</TableCell>
                <TableCell>
                  <span className="flex items-center gap-1 font-mono text-sm">
                    <GitBranch className="size-3" aria-hidden="true" />
                    {branch}
                  </span>
                </TableCell>
                <TableCell>{who}</TableCell>
                <TableCell>
                  <Badge variant={variant[status]}>{status}</Badge>
                </TableCell>
                <TableCell className="text-right">{dur}</TableCell>
                <TableCell className="text-right">{age}</TableCell>
                <TableCell className="text-right">
                  {i === 0 && (
                    <Button size="sm" variant="outline">
                      <RotateCcw aria-hidden="true" />
                      Redeploy
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
