import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const rows = [
  { id: "mentions", label: "Mentions and replies", on: [true, true, false] },
  { id: "assigned", label: "Tasks assigned to you", on: [true, true, false] },
  { id: "digest", label: "Weekly digest", on: [true, false, false] },
  { id: "security", label: "Security alerts", on: [true, true, true] },
];
const channels = ["Email", "Push", "SMS"];

export default function DarkNotifications() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Notifications</h1>
          </CardTitle>
          <CardDescription>Choose how you hear about activity.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <Table>
            <TableCaption className="sr-only">Notification channels per category</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                {channels.map((c) => (
                  <TableHead key={c} className="w-20 text-center">
                    {c}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.label}</TableCell>
                  {channels.map((c, i) => (
                    <TableCell key={c} className="text-center">
                      <Switch defaultChecked={r.on[i]} aria-label={`${r.label} by ${c}`} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Separator />
          <fieldset className="grid gap-3">
            <legend className="mb-1 font-medium">Quiet hours</legend>
            <div className="flex items-end gap-3">
              <div className="grid gap-2">
                <Label htmlFor="from">From</Label>
                <Input id="from" type="time" defaultValue="22:00" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="to">To</Label>
                <Input id="to" type="time" defaultValue="07:30" />
              </div>
            </div>
          </fieldset>
        </CardContent>
        <CardFooter className="justify-end">
          <Button>Save</Button>
        </CardFooter>
      </Card>
    </main>
  );
}
