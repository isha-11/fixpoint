import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

// Rendered with colorScheme "dark". Shows the current date to prove the clock is fixed.
export default function NotificationSettings() {
  const today = new Date().toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return (
    <div className="min-h-screen bg-background p-10 text-foreground">
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Last updated {today}. Choose what we email you about. 🔔
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <Alert>
            <Info />
            <AlertTitle>Digest is on</AlertTitle>
            <AlertDescription>You get one summary email per day at 09:00 UTC.</AlertDescription>
          </Alert>
          <div className="flex items-center justify-between">
            <Label htmlFor="marketing">Product updates</Label>
            <Switch id="marketing" defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="security">Security alerts</Label>
            <Switch id="security" />
          </div>
          <RadioGroup defaultValue="daily" className="grid gap-3">
            {["realtime", "daily", "weekly"].map((v) => (
              <div key={v} className="flex items-center gap-2">
                <RadioGroupItem value={v} id={v} />
                <Label htmlFor={v} className="capitalize">
                  {v}
                </Label>
              </div>
            ))}
          </RadioGroup>
          <div className="grid gap-3">
            <Label>Volume</Label>
            <Slider defaultValue={[40]} max={100} step={10} aria-label="Volume" />
          </div>
          <Textarea placeholder="Anything else we should know?" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost">Cancel</Button>
            <Button>Save preferences</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
