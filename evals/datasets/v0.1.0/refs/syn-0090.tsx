import { ArrowLeft, Send } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const messages: [boolean, string, string][] = [
  [false, "Are you surfing tomorrow morning?", "08:02"],
  [true, "Thinking about it. Forecast says 1.5 m and offshore wind until 11.", "08:05"],
  [false, "Perfect. Carcavelos or Costa?", "08:06"],
  [true, "Costa, it's less crowded on weekdays", "08:06"],
  [false, "Deal. Pick you up at 6:30?", "08:07"],
  [true, "See you then 🤙", "08:08"],
];

export default function Chat() {
  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex items-center gap-3 border-b px-2 py-2">
        <Button variant="ghost" size="icon" aria-label="Back to chats">
          <ArrowLeft />
        </Button>
        <Avatar>
          <AvatarFallback className="text-foreground">RC</AvatarFallback>
        </Avatar>
        <div className="grid">
          <h1 className="font-semibold">Rafael Costa</h1>
          <p className="text-sm">Online</p>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-3 overflow-hidden px-4 py-4">
        <h2 className="sr-only">Messages</h2>
        <ul className="flex flex-col gap-3">
          {messages.map(([mine, text, time]) => (
            <li
              key={time + text}
              className={cn(
                "max-w-3/4 rounded-2xl px-4 py-2 text-sm",
                mine
                  ? "self-end bg-primary text-primary-foreground"
                  : "self-start bg-secondary text-secondary-foreground",
              )}
            >
              <p>{text}</p>
              <p className="mt-1 text-right text-xs">{time}</p>
            </li>
          ))}
        </ul>
      </main>
      <form className="flex gap-2 border-t p-3" aria-label="Send a message">
        <Input aria-label="Message" placeholder="Message" />
        <Button type="submit" size="icon" aria-label="Send">
          <Send />
        </Button>
      </form>
    </div>
  );
}
