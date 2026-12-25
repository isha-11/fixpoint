import { Search, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const members = [
  { name: "Amara Okafor", email: "amara@northwind.io", role: "Owner", active: "Now" },
  { name: "Jonas Weber", email: "jonas@northwind.io", role: "Admin", active: "2 hours ago" },
  { name: "Lucía Romero", email: "lucia@northwind.io", role: "Editor", active: "Yesterday" },
  { name: "Kenji Sato", email: "kenji@northwind.io", role: "Editor", active: "3 days ago" },
  { name: "Priya Nair", email: "priya@northwind.io", role: "Viewer", active: "1 week ago" },
  { name: "Tom Becker", email: "tom@northwind.io", role: "Viewer", active: "Never" },
];

const initials = (n: string) =>
  n
    .split(" ")
    .map((p) => p[0])
    .join("");

export default function Members() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <div className="flex items-end justify-between">
          <div className="grid gap-1">
            <h1 className="text-2xl font-semibold">Team members</h1>
            <p className="text-sm text-muted-foreground">6 people have access to this workspace.</p>
          </div>
          <Button>
            <UserPlus aria-hidden="true" />
            Invite
          </Button>
        </div>
        <InputGroup className="max-w-sm">
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput aria-label="Search members" placeholder="Search by name or email" />
        </InputGroup>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox aria-label="Select all members" />
                </TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Last active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.email}>
                  <TableCell>
                    <Checkbox aria-label={`Select ${m.name}`} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback className="text-foreground">
                          {initials(m.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="grid">
                        <span className="font-medium">{m.name}</span>
                        <span className="text-muted-foreground">{m.email}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.role === "Owner" ? "default" : "secondary"}>{m.role}</Badge>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">{m.active}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </main>
  );
}
