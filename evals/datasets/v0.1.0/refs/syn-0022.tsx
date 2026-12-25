import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const people = [
  ["Sofia Marques", "Design", 2840],
  ["Daniel Kim", "Engineering", 2715],
  ["Hannah Fischer", "Sales", 2590],
  ["Omar Haddad", "Engineering", 2310],
  ["Chloé Martin", "Support", 2205],
  ["Rafael Costa", "Sales", 2140],
  ["Ines Duarte", "Design", 1980],
  ["Liam O'Brien", "Support", 1875],
  ["Mei Lin", "Engineering", 1760],
  ["Noah Schmidt", "Sales", 1690],
] as const;

export default function Leaderboard() {
  return (
    <main className="min-h-screen bg-background p-8 text-foreground">
      <Card className="mx-auto max-w-xl gap-4 py-5">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Weekly leaderboard</h1>
          </CardTitle>
          <CardDescription>Points earned 12–18 January</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-1">
            {people.map(([name, team, pts], i) => (
              <li
                key={name}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-1.5",
                  i < 3 && "bg-secondary",
                )}
              >
                <span className="w-6 text-sm font-semibold">{i + 1}</span>
                <Avatar className="size-7">
                  <AvatarFallback className="text-xs text-foreground">
                    {name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 text-sm font-medium">{name}</span>
                <Badge variant="outline">{team}</Badge>
                <span className="w-14 text-right text-sm font-semibold">
                  {pts.toLocaleString("en-US")}
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </main>
  );
}
