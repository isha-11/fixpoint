import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const sections = ["Profile", "Account", "Notifications", "Billing", "Security"];

export default function Settings() {
  return (
    <div className="min-h-screen bg-background px-12 py-10 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <div className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your account and preferences.</p>
        </div>
        <Separator />
        <div className="grid grid-cols-4 gap-10">
          <nav aria-label="Settings sections">
            <ul className="grid gap-1">
              {sections.map((s) => (
                <li key={s}>
                  <a
                    href={`/settings/${s.toLowerCase()}`}
                    aria-current={s === "Profile" ? "page" : undefined}
                    className={cn(
                      "block rounded-md px-3 py-2 text-sm font-medium hover:bg-accent",
                      s === "Profile" && "bg-accent text-accent-foreground",
                    )}
                  >
                    {s}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <main className="col-span-3 grid max-w-xl gap-5">
            <div className="grid gap-1">
              <h2 className="text-lg font-medium">Profile</h2>
              <p className="text-sm text-muted-foreground">This is how others see you.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" defaultValue="lucia.romero" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" defaultValue="lucia@northwind.io" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea id="bio" rows={3} defaultValue="Editor on the docs team." />
            </div>
            <div>
              <Button>Update profile</Button>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
