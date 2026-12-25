import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const parts = [
  ["12", "Days"],
  ["08", "Hours"],
  ["45", "Minutes"],
  ["30", "Seconds"],
];

export default function ComingSoon() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="grid max-w-xl justify-items-center gap-8 text-center">
        <p className="text-sm font-semibold tracking-widest">ORBITAL</p>
        <h1 className="text-5xl font-semibold tracking-tight">Something new is launching soon</h1>
        <dl className="grid grid-cols-4 gap-4" aria-label="Time until launch">
          {parts.map(([n, label]) => (
            <div key={label} className="grid w-24 gap-1 rounded-xl border p-4">
              <dt className="order-2 text-sm text-muted-foreground">{label}</dt>
              <dd className="order-1 text-3xl font-semibold">{n}</dd>
            </div>
          ))}
        </dl>
        <form className="flex w-full gap-2" aria-label="Join the waitlist">
          <Input type="email" aria-label="Email address" placeholder="you@example.com" />
          <Button type="submit">Join the waitlist</Button>
        </form>
      </div>
    </main>
  );
}
