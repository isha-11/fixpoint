import { ChevronRight, Hexagon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const links = ["Product", "Solutions", "Pricing", "Docs", "Customers", "Blog"];

export default function MobileMenu() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-4 py-2">
        <a href="/" className="flex items-center gap-2 font-semibold">
          <Hexagon className="size-5" aria-hidden="true" />
          Lattice
        </a>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close menu"
          aria-expanded="true"
          aria-controls="menu"
        >
          <X />
        </Button>
      </header>
      <nav id="menu" aria-label="Main" className="flex flex-1 flex-col px-4 py-4">
        <ul>
          {links.map((l) => (
            <li key={l}>
              <a
                href={`/${l.toLowerCase()}`}
                className="flex items-center justify-between py-3 text-xl font-medium"
              >
                {l}
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <Separator className="my-4" />
        <div className="grid gap-3">
          <Button size="lg" className="w-full">
            Get started
          </Button>
          <Button size="lg" variant="outline" className="w-full">
            Sign in
          </Button>
        </div>
      </nav>
    </div>
  );
}
