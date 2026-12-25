import { Button } from "@/components/ui/button";

export default function MobileAppLanding() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-background px-6 pt-12 text-center text-foreground">
      <p className="text-sm font-semibold tracking-widest">TIDEWATER</p>
      <h1 className="text-3xl font-semibold tracking-tight">Surf forecasts you can trust</h1>
      <p className="text-muted-foreground">
        Hour-by-hour swell, wind and tide for 4,000 spots, with alerts when your break turns on.
      </p>
      <div
        className="h-80 w-44 rounded-4xl border-4 border-foreground bg-muted p-3"
        aria-hidden="true"
      >
        <div className="mx-auto h-2 w-12 rounded-full bg-foreground" />
      </div>
      <div className="grid w-full gap-3">
        <Button size="lg" className="w-full">
          Download on the App Store
        </Button>
        <Button size="lg" variant="outline" className="w-full">
          Get it on Google Play
        </Button>
      </div>
    </main>
  );
}
