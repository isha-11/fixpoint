import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

export default function JobApplication() {
  return (
    <main className="min-h-screen bg-background px-10 py-8 text-foreground">
      <div className="mx-auto grid max-w-3xl gap-6">
        <header className="grid gap-1">
          <h1 className="text-2xl font-semibold">Apply: Senior Frontend Engineer</h1>
          <p className="text-sm text-muted-foreground">Remote, Europe · Full time</p>
        </header>
        <fieldset className="grid grid-cols-2 gap-4">
          <legend className="mb-3 font-medium">Personal details</legend>
          <div className="grid gap-2">
            <Label htmlFor="first">First name</Label>
            <Input id="first" autoComplete="given-name" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="last">Last name</Label>
            <Input id="last" autoComplete="family-name" />
          </div>
        </fieldset>
        <Separator />
        <fieldset className="grid grid-cols-2 gap-4">
          <legend className="mb-3 font-medium">Role</legend>
          <div className="grid gap-2">
            <Label htmlFor="team">Team</Label>
            <Select defaultValue="web">
              <SelectTrigger id="team" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="web">Web platform</SelectItem>
                <SelectItem value="growth">Growth</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="level">Experience</Label>
            <Select defaultValue="5">
              <SelectTrigger id="level" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3–5 years</SelectItem>
                <SelectItem value="5">5–8 years</SelectItem>
                <SelectItem value="8">8+ years</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 grid gap-2">
            <Label htmlFor="portfolio">Portfolio or GitHub link</Label>
            <Input id="portfolio" type="url" placeholder="https://" />
          </div>
          <div className="col-span-2 grid gap-2">
            <Label htmlFor="cover">Cover letter</Label>
            <Textarea id="cover" rows={4} />
          </div>
        </fieldset>
        <div className="flex items-center gap-2">
          <Checkbox id="consent" />
          <Label htmlFor="consent" className="font-normal">
            Keep my application on file for future roles
          </Label>
        </div>
        <div>
          <Button>Submit application</Button>
        </div>
      </div>
    </main>
  );
}
