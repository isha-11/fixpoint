import { Hexagon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SplitSignIn() {
  return (
    <div className="grid min-h-screen grid-cols-2 bg-background text-foreground">
      <aside className="flex flex-col justify-between bg-primary p-12 text-primary-foreground">
        <p className="flex items-center gap-2 text-lg font-semibold">
          <Hexagon className="size-6" aria-hidden="true" />
          Lattice
        </p>
        <figure className="grid gap-4">
          <blockquote className="text-2xl leading-snug">
            “We moved 400 pipelines in a month and our analysts finally trust the numbers.”
          </blockquote>
          <figcaption className="text-sm">Hannah Fischer, Head of Data at Brightline</figcaption>
        </figure>
      </aside>
      <main className="flex items-center justify-center p-12">
        <div className="grid w-full max-w-sm gap-6">
          <div className="grid gap-1">
            <h1 className="text-2xl font-semibold">Sign in</h1>
            <p className="text-sm text-muted-foreground">Welcome back. Enter your details.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" />
          </div>
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <a href="/forgot" className="text-sm underline underline-offset-4">
                Forgot password?
              </a>
            </div>
            <Input id="password" type="password" autoComplete="current-password" />
          </div>
          <Button className="w-full">Sign in</Button>
        </div>
      </main>
    </div>
  );
}
