import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const columns: [string, [string, string, string][]][] = [
  [
    "Backlog",
    [
      ["Audit colour tokens", "Design", "LR"],
      ["Export to PDF", "Feature", "KS"],
      ["Rate limit webhooks", "Backend", "JW"],
    ],
  ],
  [
    "In progress",
    [
      ["Checkout redesign", "Design", "LR"],
      ["Search indexing", "Backend", "JW"],
    ],
  ],
  [
    "Review",
    [
      ["Onboarding emails", "Growth", "PN"],
      ["Fix date picker focus", "Bug", "KS"],
    ],
  ],
  [
    "Done",
    [
      ["SSO for Business plan", "Feature", "AO"],
      ["Upgrade to React 19", "Chore", "JW"],
      ["Billing page copy", "Growth", "PN"],
    ],
  ],
];

export default function Board() {
  return (
    <main className="min-h-screen bg-muted p-8 text-foreground">
      <h1 className="mb-6 text-2xl font-semibold">Sprint 14 board</h1>
      <div className="grid grid-cols-4 gap-4">
        {columns.map(([title, tasks]) => (
          <section key={title} aria-label={title} className="grid content-start gap-3">
            <h2 className="flex items-center gap-2 px-1 text-sm font-semibold">
              {title}
              <Badge variant="outline" className="bg-background">
                {tasks.length}
              </Badge>
            </h2>
            {tasks.map(([name, label, who]) => (
              <Card key={name} className="gap-3 py-4">
                <CardHeader className="px-4">
                  <CardTitle className="text-sm">{name}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between px-4">
                  <Badge variant="secondary">{label}</Badge>
                  <Avatar className="size-6">
                    <AvatarFallback className="text-xs text-foreground">{who}</AvatarFallback>
                  </Avatar>
                </CardContent>
              </Card>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
