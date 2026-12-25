import { Bot, Globe, Layers, Lock, Sparkles, Zap } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const tiles = [
  {
    icon: Sparkles,
    title: "Write with AI",
    text: "Draft, summarise and rewrite inside any doc.",
    span: "col-span-2 row-span-2",
  },
  {
    icon: Zap,
    title: "Instant sync",
    text: "Every change, everywhere, in milliseconds.",
    span: "col-span-2",
  },
  {
    icon: Layers,
    title: "Templates",
    text: "Start from 200+ team-made templates.",
    span: "col-span-2",
  },
  { icon: Lock, title: "SSO", text: "SAML and SCIM on Business.", span: "" },
  { icon: Globe, title: "Offline", text: "Keep working on a plane.", span: "" },
  { icon: Bot, title: "Automations", text: "Rules that tidy up for you.", span: "col-span-2" },
];

export default function Bento() {
  return (
    <main className="min-h-screen bg-background px-10 py-12 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-8">
        <h1 className="text-4xl font-semibold tracking-tight">Built for how teams work now</h1>
        <div className="grid auto-rows-fr grid-cols-4 gap-4">
          {tiles.map((t, i) => (
            <Card
              key={t.title}
              className={cn("justify-end", t.span, i === 0 && "bg-primary text-primary-foreground")}
            >
              <CardHeader>
                <t.icon className={cn("mb-2", i === 0 ? "size-10" : "size-6")} aria-hidden="true" />
                <CardTitle className={i === 0 ? "text-2xl" : ""}>
                  <h2>{t.title}</h2>
                </CardTitle>
                <CardDescription className={i === 0 ? "text-primary-foreground" : ""}>
                  {t.text}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
