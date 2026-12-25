import { Flame, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const courses = [
  ["Design systems fundamentals", "12 lessons", 100],
  ["Accessible components", "18 lessons", 45],
  ["Motion for interfaces", "9 lessons", 10],
] as const;

export default function Learning() {
  return (
    <main className="grid min-h-screen content-start gap-6 bg-background p-10 text-foreground">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Welcome back, Daniel</h1>
        <Badge variant="outline" className="gap-1 px-3 py-1 text-sm">
          <Flame className="size-4" aria-hidden="true" />
          12-day streak
        </Badge>
      </div>
      <Card className="flex-row items-center justify-between px-6">
        <div className="grid gap-2">
          <CardDescription>Continue learning</CardDescription>
          <CardTitle className="text-xl">
            <h2>Accessible components · Lesson 9: Focus management in dialogs</h2>
          </CardTitle>
          <div className="flex items-center gap-3">
            <Progress value={45} aria-label="Course progress" className="w-80" />
            <span className="text-sm">45% complete</span>
          </div>
        </div>
        <Button size="lg">
          <PlayCircle aria-hidden="true" />
          Resume
        </Button>
      </Card>
      <section aria-labelledby="enrolled" className="grid gap-3">
        <h2 id="enrolled" className="text-lg font-semibold">
          Your courses
        </h2>
        <div className="grid grid-cols-3 gap-4">
          {courses.map(([title, lessons, pct]) => (
            <Card key={title} className="pt-0">
              <div className="aspect-video rounded-t-xl bg-muted" aria-hidden="true" />
              <CardHeader>
                <CardTitle>
                  <h3>{title}</h3>
                </CardTitle>
                <CardDescription>{lessons}</CardDescription>
              </CardHeader>
              <CardContent />
              <CardFooter className="gap-3">
                <Progress value={pct} aria-label={`${title} progress`} />
                <span className="text-sm">{pct === 100 ? "Done" : `${pct}%`}</span>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
