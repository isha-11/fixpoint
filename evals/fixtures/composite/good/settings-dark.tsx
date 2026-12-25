import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

export default function Settings() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>
            <h1>Notifications</h1>
          </CardTitle>
          <CardDescription>Choose what we email you about.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="updates">Product updates</Label>
            <Switch id="updates" defaultChecked />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <Label htmlFor="security">Security alerts</Label>
            <Switch id="security" defaultChecked />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
