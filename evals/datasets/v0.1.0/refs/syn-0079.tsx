import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotificationPrompt() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background px-6 pt-24 pb-8 text-center text-foreground">
      <div className="flex size-32 items-center justify-center rounded-full bg-secondary">
        <Bell className="size-14" aria-hidden="true" />
      </div>
      <h1 className="mt-10 text-2xl font-semibold">Never miss a good swell</h1>
      <p className="mt-3 text-muted-foreground">
        Turn on notifications and we'll tell you when conditions at your saved spots match what you
        like to surf. No more than one alert a day.
      </p>
      <div className="mt-auto grid w-full gap-3">
        <Button size="lg" className="w-full">
          Turn on notifications
        </Button>
        <Button size="lg" variant="ghost" className="w-full">
          Not now
        </Button>
      </div>
    </main>
  );
}
