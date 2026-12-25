import { Search } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const groups: [string, [string, string[]][]][] = [
  [
    "General",
    [
      ["Open command palette", ["Ctrl", "K"]],
      ["Search", ["/"]],
      ["Show shortcuts", ["?"]],
    ],
  ],
  [
    "Editor",
    [
      ["Bold", ["Ctrl", "B"]],
      ["Insert link", ["Ctrl", "K"]],
      ["Toggle checklist", ["Ctrl", "Shift", "7"]],
    ],
  ],
  [
    "Navigation",
    [
      ["Go to inbox", ["G", "I"]],
      ["Go to projects", ["G", "P"]],
      ["Previous page", ["Alt", "←"]],
    ],
  ],
];

export default function Shortcuts() {
  return (
    <main className="min-h-screen bg-background px-10 py-8 text-foreground">
      <div className="mx-auto grid max-w-3xl gap-6">
        <h1 className="text-2xl font-semibold">Keyboard shortcuts</h1>
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput aria-label="Search shortcuts" placeholder="Search shortcuts" />
        </InputGroup>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Action</TableHead>
              <TableHead className="text-right">Shortcut</TableHead>
            </TableRow>
          </TableHeader>
          {groups.map(([area, rows]) => (
            <TableBody key={area}>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="colgroup" colSpan={2} className="pt-5 text-sm font-semibold">
                  {area}
                </TableHead>
              </TableRow>
              {rows.map(([action, keys]) => (
                <TableRow key={action}>
                  <TableCell>{action}</TableCell>
                  <TableCell className="text-right">
                    <KbdGroup>
                      {keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </KbdGroup>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          ))}
        </Table>
      </div>
    </main>
  );
}
