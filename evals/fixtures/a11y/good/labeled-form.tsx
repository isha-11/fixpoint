import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Signup() {
  return (
    <main className="mx-auto grid max-w-sm gap-4 p-8">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete="new-password" />
      </div>
      <Button type="submit">Sign up</Button>
    </main>
  );
}
