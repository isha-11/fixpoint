import { Bell, Heart, Home, Inbox, MessageCircle, PlusSquare, Search, User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const posts = [
  {
    who: "Sofia Marques",
    initials: "SM",
    when: "2h",
    text: "First light over the Tagus this morning. Worth the 6am alarm.",
  },
  {
    who: "Daniel Kim",
    initials: "DK",
    when: "5h",
    text: "Shipped the new onboarding flow today. Thanks to everyone who tested it!",
  },
];
const tabs = [
  { icon: Home, label: "Home" },
  { icon: Search, label: "Search" },
  { icon: PlusSquare, label: "Create" },
  { icon: Inbox, label: "Inbox" },
  { icon: User, label: "Profile" },
];

export default function Feed() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-4 py-2">
        <h1 className="text-lg font-bold">Driftwood</h1>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell />
        </Button>
      </header>
      <main className="grid flex-1 content-start gap-3 p-3">
        {posts.map((p) => (
          <Card key={p.who} className="gap-3 py-4">
            <CardHeader className="flex items-center gap-3 px-4">
              <Avatar>
                <AvatarFallback className="text-foreground">{p.initials}</AvatarFallback>
              </Avatar>
              <div className="grid">
                <span className="text-sm font-medium">{p.who}</span>
                <span className="text-sm text-muted-foreground">{p.when} ago</span>
              </div>
            </CardHeader>
            <CardContent className="px-4 text-sm">{p.text}</CardContent>
            <CardFooter className="gap-1 px-2">
              <Button variant="ghost" size="sm">
                <Heart aria-hidden="true" />
                Like
              </Button>
              <Button variant="ghost" size="sm">
                <MessageCircle aria-hidden="true" />
                Comment
              </Button>
            </CardFooter>
          </Card>
        ))}
      </main>
      <nav aria-label="Primary" className="sticky bottom-0 border-t bg-background">
        <ul className="grid grid-cols-5">
          {tabs.map((t, i) => (
            <li key={t.label}>
              <a
                href={`/${t.label.toLowerCase()}`}
                aria-current={i === 0 ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2 text-xs",
                  i === 0 ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                <t.icon className="size-5" aria-hidden="true" />
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
