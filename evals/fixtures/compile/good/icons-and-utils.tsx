import { Bell, Check, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const items = [
  { icon: Bell, label: "Notifications", done: true },
  { icon: Settings, label: "Preferences", done: false },
];

export default function Checklist() {
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="mb-4 text-xl font-semibold">Setup</h1>
      <ul className="grid gap-2">
        {items.map(({ icon: Icon, label, done }) => (
          <li key={label} className={cn("flex items-center gap-2 rounded-md border p-3", done && "bg-muted")}>
            <Icon className="size-4" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            {done ? <Check className="size-4 text-primary" aria-label="Done" /> : null}
          </li>
        ))}
      </ul>
      <Button className="mt-4">Continue</Button>
    </main>
  );
}
