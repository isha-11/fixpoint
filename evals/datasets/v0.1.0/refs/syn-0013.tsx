import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export default function MobileSignIn() {
  return (
    <main className="flex min-h-screen flex-col gap-6 bg-background px-6 py-12 text-foreground">
      <div className="grid gap-2 text-center">
        <p className="text-sm font-semibold tracking-wide">TIDEWATER</p>
        <h1 className="text-2xl font-semibold">Welcome back</h1>
      </div>
      <div className="grid gap-3">
        <Button variant="outline" className="w-full">
          Continue with Google
        </Button>
        <Button variant="outline" className="w-full">
          Continue with GitHub
        </Button>
      </div>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Separator className="flex-1" />
        or
        <Separator className="flex-1" />
      </div>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" />
        </div>
        <Button className="w-full">Sign in</Button>
      </div>
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <a href="/sign-up" className="font-medium text-foreground underline underline-offset-4">
          Create an account
        </a>
      </p>
    </main>
  );
}
