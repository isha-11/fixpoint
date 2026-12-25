import { Bell, GitBranch, Lock, Search, Users, Zap } from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "Instant sync",
    text: "Changes appear for everyone in under 100 milliseconds.",
  },
  {
    icon: Search,
    title: "Search everything",
    text: "Find any doc, task or comment across all your projects.",
  },
  {
    icon: GitBranch,
    title: "Version history",
    text: "Compare and restore any version of any page.",
  },
  {
    icon: Users,
    title: "Guest access",
    text: "Invite clients to a single project without extra seats.",
  },
  {
    icon: Bell,
    title: "Smart notifications",
    text: "Get pinged about what matters and nothing else.",
  },
  {
    icon: Lock,
    title: "Enterprise security",
    text: "SSO, audit logs and encryption at rest by default.",
  },
];

export default function Features() {
  return (
    <main className="min-h-screen bg-background px-10 py-20 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-14">
        <div className="mx-auto grid max-w-2xl gap-3 text-center">
          <h1 className="text-4xl font-semibold tracking-tight">Everything your team needs</h1>
          <p className="text-lg text-muted-foreground">
            One tool for planning, writing and deciding, built to stay out of your way.
          </p>
        </div>
        <ul className="grid grid-cols-3 gap-x-10 gap-y-12">
          {features.map((f) => (
            <li key={f.title} className="grid gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <f.icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="text-muted-foreground">{f.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
