import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function Preferences() {
  return (
    <main className="mx-auto grid max-w-md gap-4 p-8">
      <h1 className="text-2xl font-semibold">Preferences</h1>
      <div className="flex items-center gap-2">
        <input id="digest" type="checkbox" />
        <Label htmlFor="digest">Weekly digest</Label>
      </div>
      <Label htmlFor="lang">Language</Label>
      <select id="lang" className="rounded-md border px-3 py-2">
        <option>English</option>
        <option>Deutsch</option>
      </select>
      <hr />
      <Button>Save</Button>
    </main>
  );
}
