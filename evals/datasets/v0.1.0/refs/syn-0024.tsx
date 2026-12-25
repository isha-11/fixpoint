import { GitMerge, MessageSquare, Rocket, Tag, UserPlus } from "lucide-react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

const events = [
  {
    icon: Rocket,
    who: "Amara Okafor",
    what: "deployed version 2.14.0 to production",
    when: "4 minutes ago",
  },
  {
    icon: GitMerge,
    who: "Jonas Weber",
    what: "merged “Faster search indexing” into main",
    when: "38 minutes ago",
  },
  {
    icon: MessageSquare,
    who: "Lucía Romero",
    what: "commented on “Checkout redesign”",
    when: "1 hour ago",
  },
  {
    icon: Tag,
    who: "Kenji Sato",
    what: "labelled 6 issues as “needs triage”",
    when: "3 hours ago",
  },
  {
    icon: UserPlus,
    who: "Priya Nair",
    what: "invited tom@northwind.io as a viewer",
    when: "Yesterday",
  },
  {
    icon: Rocket,
    who: "Amara Okafor",
    what: "deployed version 2.13.2 to staging",
    when: "Yesterday",
  },
];

export default function Activity() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Activity</h1>
          </CardTitle>
          <CardAction className="flex items-center gap-2">
            <Label htmlFor="type" className="text-sm">
              Show
            </Label>
            <NativeSelect id="type" defaultValue="all" size="sm">
              <NativeSelectOption value="all">All events</NativeSelectOption>
              <NativeSelectOption value="deploy">Deploys</NativeSelectOption>
              <NativeSelectOption value="comment">Comments</NativeSelectOption>
            </NativeSelect>
          </CardAction>
        </CardHeader>
        <CardContent>
          <ol className="relative grid gap-6 border-l pl-6">
            {events.map((e, i) => (
              <li key={`${e.what}-${i}`} className="relative">
                <span className="absolute -left-10 flex size-8 items-center justify-center rounded-full border bg-background">
                  <e.icon className="size-4" aria-hidden="true" />
                </span>
                <p className="text-sm">
                  <span className="font-medium">{e.who}</span> {e.what}
                </p>
                <p className="text-sm text-muted-foreground">{e.when}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </main>
  );
}
