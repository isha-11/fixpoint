import { Hash, SendHorizontal } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const channels = ["general", "design", "engineering", "launch-q1", "random"];
const messages = [
  ["Amara Okafor", "09:14", "Launch checklist is in the doc. Please add your owners by Friday."],
  ["Jonas Weber", "09:20", "Search indexing is done, benchmarks look good. Writing it up now."],
  ["Lucía Romero", "09:31", "New hero illustrations are uploaded to the brand folder."],
  [
    "Kenji Sato",
    "09:42",
    "The date picker bug is fixed in staging. Can someone double-check on Safari?",
  ],
];

export default function TeamChat() {
  return (
    <div className="flex h-screen bg-background text-foreground">
      <nav aria-label="Channels" className="w-56 border-r p-4">
        <p className="mb-3 font-semibold">Northwind</p>
        <ul className="grid gap-1 text-sm">
          {channels.map((c) => (
            <li key={c}>
              <a
                href={`/c/${c}`}
                aria-current={c === "launch-q1" ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1.5",
                  c === "launch-q1" && "bg-accent font-medium",
                )}
              >
                <Hash className="size-4" aria-hidden="true" />
                {c}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b px-6 py-3">
          <h1 className="flex items-center gap-1 font-semibold">
            <Hash className="size-4" aria-hidden="true" />
            launch-q1
          </h1>
          <p className="text-sm">14 members</p>
        </header>
        <main className="flex-1 px-6 py-4">
          <h2 className="sr-only">Messages</h2>
          <ul className="grid gap-5">
            {messages.map(([who, time, text]) => (
              <li key={time} className="flex gap-3">
                <Avatar>
                  <AvatarFallback className="text-foreground">
                    {who
                      .split(" ")
                      .map((p) => p[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="grid gap-1">
                  <p className="text-sm">
                    <span className="font-semibold">{who}</span>{" "}
                    <span className="text-muted-foreground">{time}</span>
                  </p>
                  <p className="text-sm">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </main>
        <form className="flex items-end gap-2 border-t p-4" aria-label="Message #launch-q1">
          <Textarea aria-label="Message" placeholder="Message #launch-q1" rows={2} />
          <Button type="submit" size="icon" aria-label="Send">
            <SendHorizontal />
          </Button>
        </form>
      </div>
    </div>
  );
}
