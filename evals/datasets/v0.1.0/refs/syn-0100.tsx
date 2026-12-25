import { ChevronDown, Pause, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export default function NowPlaying() {
  return (
    <main className="flex min-h-screen flex-col gap-6 bg-background px-6 py-6 text-foreground">
      <header className="flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="Minimise player">
          <ChevronDown />
        </Button>
        <h1 className="text-sm font-medium">Now playing</h1>
        <span className="size-9" aria-hidden="true" />
      </header>
      <div className="mt-4 aspect-square w-full rounded-xl bg-muted" aria-hidden="true" />
      <div className="grid gap-1">
        <p className="text-2xl font-semibold">Low Tide</p>
        <p className="text-muted-foreground">The Quiet Ferries</p>
      </div>
      <div className="grid gap-2">
        <Progress value={38} aria-label="Playback position" />
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>1:24</span>
          <span>3:41</span>
        </div>
      </div>
      <div className="flex items-center justify-center gap-8">
        <Button variant="ghost" size="icon" aria-label="Previous track" className="size-12">
          <SkipBack className="size-6" />
        </Button>
        <Button size="icon" aria-label="Pause" className="size-16 rounded-full">
          <Pause className="size-7" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Next track" className="size-12">
          <SkipForward className="size-6" />
        </Button>
      </div>
    </main>
  );
}
