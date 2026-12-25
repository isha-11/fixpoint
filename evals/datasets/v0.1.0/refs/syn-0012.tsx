import { Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export default function NewProject() {
  return (
    <main className="min-h-screen bg-muted p-10 text-foreground">
      <section
        aria-labelledby="title"
        className="mx-auto grid max-w-xl gap-6 rounded-xl border bg-card p-8 text-card-foreground shadow-sm"
      >
        <div className="grid gap-1">
          <h1 id="title" className="text-xl font-semibold">
            New project
          </h1>
          <p className="text-sm text-muted-foreground">
            Projects group your boards, docs and files.
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="pname">Project name</Label>
          <Input id="pname" defaultValue="Website relaunch" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="pdesc">Description</Label>
          <Textarea id="pdesc" rows={3} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="template">Template</Label>
          <Select defaultValue="kanban">
            <SelectTrigger id="template" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="blank">Blank</SelectItem>
              <SelectItem value="kanban">Kanban board</SelectItem>
              <SelectItem value="roadmap">Roadmap</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <fieldset>
          <legend className="mb-3 text-sm font-medium">Visibility</legend>
          <RadioGroup defaultValue="private" className="grid gap-3">
            <Label
              htmlFor="private"
              className="flex items-start gap-3 rounded-lg border p-4 font-normal"
            >
              <RadioGroupItem value="private" id="private" />
              <Lock className="size-4" aria-hidden="true" />
              <span className="grid gap-1">
                <span className="font-medium">Private</span>
                <span className="text-muted-foreground">Only invited members can see it.</span>
              </span>
            </Label>
            <Label
              htmlFor="public"
              className="flex items-start gap-3 rounded-lg border p-4 font-normal"
            >
              <RadioGroupItem value="public" id="public" />
              <Globe className="size-4" aria-hidden="true" />
              <span className="grid gap-1">
                <span className="font-medium">Public</span>
                <span className="text-muted-foreground">Anyone in the workspace can view it.</span>
              </span>
            </Label>
          </RadioGroup>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button variant="outline">Cancel</Button>
          <Button>Create project</Button>
        </div>
      </section>
    </main>
  );
}
