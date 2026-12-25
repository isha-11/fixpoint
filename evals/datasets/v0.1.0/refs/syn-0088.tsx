import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const members = [
  ["Amara Okafor", "Owner"],
  ["Jonas Weber", "Admin"],
  ["Lucía Romero", "Editor"],
  ["Kenji Sato", "Editor"],
  ["Priya Nair", "Viewer"],
];

export default function MemberSheet() {
  return (
    <div className="min-h-screen bg-background p-10 text-foreground">
      <h1 className="mb-6 text-2xl font-semibold">Members</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map(([n, r]) => (
            <TableRow key={n}>
              <TableCell>{n}</TableCell>
              <TableCell>{r}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Sheet defaultOpen>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Edit member</SheetTitle>
            <SheetDescription>Changes apply the next time Lucía signs in.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-4 px-4">
            <div className="grid gap-2">
              <Label htmlFor="m-name">Name</Label>
              <Input id="m-name" defaultValue="Lucía Romero" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="m-email">Email</Label>
              <Input id="m-email" type="email" defaultValue="lucia@northwind.io" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="m-role">Role</Label>
              <NativeSelect id="m-role" defaultValue="editor" className="w-full">
                <NativeSelectOption value="admin">Admin</NativeSelectOption>
                <NativeSelectOption value="editor">Editor</NativeSelectOption>
                <NativeSelectOption value="viewer">Viewer</NativeSelectOption>
              </NativeSelect>
            </div>
          </div>
          <SheetFooter>
            <Button>Save changes</Button>
            <Button variant="outline">Remove from workspace</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
