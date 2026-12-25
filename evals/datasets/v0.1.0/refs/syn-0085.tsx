import { Archive, File, Inbox, Send, Trash2 } from "lucide-react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const folders = [
  { icon: Inbox, label: "Inbox", count: 12 },
  { icon: File, label: "Drafts", count: 3 },
  { icon: Send, label: "Sent" },
  { icon: Archive, label: "Archive" },
  { icon: Trash2, label: "Trash" },
];
const mail = [
  ["Jonas Weber", "Q1 roadmap review", "Can we move the review to Thursday? I'd like to…"],
  ["Priya Nair", "Onboarding emails, round 2", "New drafts are in the doc. The big change is…"],
  [
    "Brightline Billing",
    "Your invoice INV-2026-014",
    "Thanks for your business. Your invoice for…",
  ],
  ["Kenji Sato", "Date picker focus bug", "Found it: the popover steals focus on open when…"],
  ["Amara Okafor", "Offsite in March", "Lisbon it is! I booked the venue for the 12th…"],
];

export default function Mail() {
  return (
    <div className="h-screen bg-background text-foreground">
      <h1 className="sr-only">Mail</h1>
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize="18%">
          <nav aria-label="Folders" className="p-3">
            <ul className="grid gap-1 text-sm">
              {folders.map((f, i) => (
                <li key={f.label}>
                  <a
                    href={`/${f.label.toLowerCase()}`}
                    aria-current={i === 0 ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2",
                      i === 0 && "bg-accent font-medium",
                    )}
                  >
                    <f.icon className="size-4" aria-hidden="true" />
                    <span className="flex-1">{f.label}</span>
                    {f.count && <span>{f.count}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="37%">
          <ul className="grid gap-2 p-3">
            {mail.map(([from, subject, preview], i) => (
              <li
                key={subject}
                className={cn("grid gap-1 rounded-lg border p-3 text-sm", i === 0 && "bg-accent")}
              >
                <span className="font-semibold">{from}</span>
                <span className="font-medium">{subject}</span>
                <span className="line-clamp-1">{preview}</span>
              </li>
            ))}
          </ul>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="45%">
          <article className="grid gap-4 p-6">
            <div className="grid gap-1">
              <h2 className="text-lg font-semibold">Q1 roadmap review</h2>
              <p className="text-sm">From Jonas Weber · Today, 09:12</p>
            </div>
            <Separator />
            <div className="grid gap-3 text-sm leading-6">
              <p>Hi all,</p>
              <p>
                Can we move the review to Thursday? I'd like to include the search indexing results,
                and the benchmarks finish on Wednesday night.
              </p>
              <p>Same time, same room. Shout if that doesn't work.</p>
              <p>Jonas</p>
            </div>
          </article>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
