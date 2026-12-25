import type { LucideIcon } from "lucide-react";
import { Bell, ChevronRight, CircleHelp, KeyRound, Lock, User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const groups: { title: string; rows: { icon: LucideIcon; label: string }[] }[] = [
  {
    title: "Account",
    rows: [
      { icon: User, label: "Personal details" },
      { icon: KeyRound, label: "Password and sign-in" },
    ],
  },
  {
    title: "Privacy",
    rows: [{ icon: Lock, label: "Privacy and data" }],
  },
  {
    title: "Notifications",
    rows: [{ icon: Bell, label: "Push and email" }],
  },
  {
    title: "Help",
    rows: [{ icon: CircleHelp, label: "Help centre" }],
  },
];

export default function MobileSettings() {
  return (
    <main className="min-h-screen bg-muted px-4 pt-10 pb-6 text-foreground">
      <h1 className="mb-4 text-3xl font-bold">Settings</h1>
      <a href="/profile" className="mb-6 flex items-center gap-3 rounded-xl bg-card p-4">
        <Avatar className="size-12">
          <AvatarFallback className="text-foreground">AS</AvatarFallback>
        </Avatar>
        <span className="grid flex-1">
          <span className="font-semibold">Ana Silva</span>
          <span className="text-sm text-muted-foreground">ana.silva@example.com</span>
        </span>
        <ChevronRight className="size-5" aria-hidden="true" />
      </a>
      <div className="grid gap-5">
        {groups.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h2 className="mb-2 px-2 text-sm font-medium">{g.title}</h2>
            <ul className="divide-y rounded-xl bg-card">
              {g.rows.map((r) => (
                <li key={r.label}>
                  <a
                    href={`/settings/${r.label.toLowerCase().replaceAll(" ", "-")}`}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <r.icon className="size-5" aria-hidden="true" />
                    <span className="flex-1">{r.label}</span>
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
