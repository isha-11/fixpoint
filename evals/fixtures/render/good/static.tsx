import { Button } from "@/components/ui/button";

export default function Hero() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-8">
      <div className="max-w-lg text-center">
        <h1 className="text-4xl font-bold tracking-tight">Ship faster</h1>
        <p className="mt-4 text-muted-foreground">A static page mounts with no errors.</p>
        <Button className="mt-6">Start</Button>
      </div>
    </main>
  );
}
