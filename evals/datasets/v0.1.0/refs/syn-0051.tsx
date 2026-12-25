import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const team = [
  ["Sofia Marques", "Co-founder, CEO"],
  ["Daniel Kim", "Co-founder, CTO"],
  ["Hannah Fischer", "Head of Product"],
  ["Omar Haddad", "Staff Engineer"],
  ["Chloé Martin", "Design Lead"],
  ["Rafael Costa", "Head of Sales"],
  ["Ines Duarte", "Customer Success"],
  ["Mei Lin", "Data Engineer"],
];

export default function Team() {
  return (
    <main className="min-h-screen bg-background px-10 py-14 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-12">
        <div className="mx-auto grid max-w-2xl gap-3 text-center">
          <h1 className="text-4xl font-semibold tracking-tight">Meet the team</h1>
          <p className="text-lg text-muted-foreground">
            We are a remote team of 24 across nine countries, building calmer tools for work.
          </p>
        </div>
        <ul className="grid grid-cols-4 gap-x-6 gap-y-10">
          {team.map(([name, role]) => (
            <li key={name} className="grid justify-items-center gap-3 text-center">
              <Avatar className="size-24">
                <AvatarFallback className="text-2xl text-foreground">
                  {name
                    .split(" ")
                    .map((p) => p[0])
                    .join("")}
                </AvatarFallback>
              </Avatar>
              <div className="grid">
                <span className="font-semibold">{name}</span>
                <span className="text-sm text-muted-foreground">{role}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
