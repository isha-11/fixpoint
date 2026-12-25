import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const keys = [
  {
    name: "Production server",
    key: "sk_live_••••••••4f2a",
    created: "3 Nov 2025",
    used: "2 minutes ago",
  },
  { name: "Staging", key: "sk_test_••••••••91cc", created: "3 Nov 2025", used: "Yesterday" },
  {
    name: "Analytics export",
    key: "sk_live_••••••••07de",
    created: "19 Dec 2025",
    used: "6 days ago",
  },
  { name: "Local development", key: "sk_test_••••••••b318", created: "8 Jan 2026", used: "Never" },
];

export default function ApiKeys() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <div className="flex items-start justify-between gap-8">
          <div className="grid gap-2">
            <h1 className="text-2xl font-semibold">API keys</h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Keys authenticate requests to the API. Keep them secret: anyone with a live key can
              read and change your data. Revoked keys stop working immediately.
            </p>
          </div>
          <Button>
            <Plus aria-hidden="true" />
            Create key
          </Button>
        </div>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys.map((k) => (
                <TableRow key={k.key}>
                  <TableCell className="font-medium">{k.name}</TableCell>
                  <TableCell className="font-mono text-sm">{k.key}</TableCell>
                  <TableCell>{k.created}</TableCell>
                  <TableCell>{k.used}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" aria-label={`Revoke ${k.name} key`}>
                      Revoke
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </main>
  );
}
