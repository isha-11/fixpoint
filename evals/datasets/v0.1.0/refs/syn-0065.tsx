import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const pipeline = [
  ["Applied", 214],
  ["Screening", 58],
  ["Interview", 21],
  ["Offer", 6],
  ["Hired", 3],
] as const;
const leave = [
  ["Jonas Weber", "Holiday", "12–16 Jan"],
  ["Priya Nair", "Sick leave", "14–15 Jan"],
  ["Tom Becker", "Parental leave", "Until 30 Mar"],
  ["Mei Lin", "Holiday", "15–19 Jan"],
];

export default function People() {
  return (
    <main className="grid min-h-screen content-start gap-4 bg-background p-10 text-foreground">
      <h1 className="text-2xl font-semibold">People</h1>
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardDescription>Headcount</CardDescription>
            <CardTitle className="text-3xl">128</CardTitle>
            <CardDescription>+6 this quarter</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Open roles</CardDescription>
            <CardTitle className="text-3xl">9</CardTitle>
            <CardDescription>4 in engineering</CardDescription>
          </CardHeader>
        </Card>
        <Card className="col-span-2 row-span-2">
          <CardHeader>
            <CardTitle>
              <h2>On leave this week</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-4">
              {leave.map(([name, type, when]) => (
                <li key={name} className="flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback className="text-foreground">
                      {name
                        .split(" ")
                        .map((p) => p[0])
                        .join("")}
                    </AvatarFallback>
                  </Avatar>
                  <span className="grid flex-1 text-sm">
                    <span className="font-medium">{name}</span>
                    <span className="text-muted-foreground">{type}</span>
                  </span>
                  <span className="text-sm">{when}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>
              <h2>Hiring pipeline</h2>
            </CardTitle>
            <CardDescription>All open roles</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {pipeline.map(([stage, n]) => (
              <div key={stage} className="grid grid-cols-6 items-center gap-3 text-sm">
                <span>{stage}</span>
                <Progress
                  value={(n / 214) * 100}
                  aria-label={`${stage}: ${n} candidates`}
                  className="col-span-4"
                />
                <span className="text-right font-medium">{n}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
