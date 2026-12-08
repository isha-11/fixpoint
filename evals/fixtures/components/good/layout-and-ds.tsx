import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function Stats() {
  return (
    <main className="grid grid-cols-2 gap-4 p-8">
      <section className="col-span-2 flex items-center gap-2">
        <h1 className="text-2xl font-semibold">Overview</h1>
        <Badge>Live</Badge>
      </section>
      <Card>
        <CardHeader>
          <CardTitle>Visitors</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">12,480</div>
          <Separator className="my-3" />
          <span className="text-sm text-muted-foreground">+8% this week</span>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Signups</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">342</div>
        </CardContent>
      </Card>
    </main>
  );
}
