import { Hexagon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";

export default function SiteHeader() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-10 py-3">
        <a href="/" className="flex items-center gap-2 font-semibold">
          <Hexagon className="size-5" aria-hidden="true" />
          Lattice
        </a>
        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Product</NavigationMenuTrigger>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Solutions</NavigationMenuTrigger>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink href="/pricing" className={navigationMenuTriggerStyle()}>
                Pricing
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink href="/docs" className={navigationMenuTriggerStyle()}>
                Docs
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
        <div className="flex gap-2">
          <Button variant="ghost">Sign in</Button>
          <Button>Get started</Button>
        </div>
      </header>
      <main className="mx-auto grid max-w-3xl gap-6 px-6 pt-32 text-center">
        <h1 className="text-5xl font-semibold tracking-tight">
          Data pipelines your whole team can read
        </h1>
        <p className="text-lg text-muted-foreground">
          Build, test and ship transformations in plain SQL, with lineage and alerts built in.
        </p>
      </main>
    </div>
  );
}
