import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

const topics = [
  { id: "product", label: "Product updates", hint: "New features and improvements." },
  { id: "events", label: "Events", hint: "Webinars, meetups and conference talks." },
  { id: "tips", label: "Tips and tutorials", hint: "Short guides to get more out of the app." },
  { id: "research", label: "Research invitations", hint: "Help shape what we build next." },
];

export default function EmailPreferences() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-2xl gap-6">
        <h1 className="text-2xl font-semibold">Email preferences</h1>
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="grid gap-1">
            <Label htmlFor="all">Marketing email</Label>
            <p className="text-sm text-muted-foreground">
              Turn off to stop all non-essential email.
            </p>
          </div>
          <Switch id="all" defaultChecked />
        </div>
        <fieldset className="grid gap-4">
          <legend className="mb-2 font-medium">Topics</legend>
          {topics.map((t, i) => (
            <div key={t.id} className="flex items-start gap-3">
              <Checkbox id={t.id} defaultChecked={i < 2} aria-describedby={`${t.id}-hint`} />
              <div className="grid gap-1">
                <Label htmlFor={t.id}>{t.label}</Label>
                <p id={`${t.id}-hint`} className="text-sm text-muted-foreground">
                  {t.hint}
                </p>
              </div>
            </div>
          ))}
        </fieldset>
        <Separator />
        <fieldset>
          <legend className="mb-3 font-medium">Digest</legend>
          <RadioGroup defaultValue="weekly" className="flex gap-6">
            <div className="flex items-center gap-2">
              <RadioGroupItem value="daily" id="daily" />
              <Label htmlFor="daily">Daily</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="weekly" id="weekly" />
              <Label htmlFor="weekly">Weekly</Label>
            </div>
          </RadioGroup>
        </fieldset>
        <div>
          <Button>Save preferences</Button>
        </div>
      </div>
    </main>
  );
}
