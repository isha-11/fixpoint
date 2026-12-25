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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const campaigns = [
  ["January newsletter", "Email", "48,210", "41.2%", "6.8%"],
  ["Winter sale retargeting", "Social", "120,400", "—", "2.1%"],
  ["Trial day 3 nudge", "Email", "3,904", "58.9%", "12.4%"],
  ["Product Hunt launch", "Social", "18,300", "—", "4.7%"],
  ["Abandoned cart", "Push", "6,712", "22.5%", "9.3%"],
];

export default function Campaigns() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Campaigns</h1>
          <Button>New campaign</Button>
        </div>
        <Tabs defaultValue="active">
          <TabsList>
            <TabsTrigger value="active">Active (5)</TabsTrigger>
            <TabsTrigger value="scheduled">Scheduled (2)</TabsTrigger>
            <TabsTrigger value="finished">Finished (31)</TabsTrigger>
          </TabsList>
          <TabsContent value="active" className="pt-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead className="text-right">Sent</TableHead>
                  <TableHead className="text-right">Open rate</TableHead>
                  <TableHead className="text-right">Click rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map(([name, ch, sent, open, click]) => (
                  <TableRow key={name}>
                    <TableCell className="font-medium">{name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{ch}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{sent}</TableCell>
                    <TableCell className="text-right">{open}</TableCell>
                    <TableCell className="text-right">{click}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
