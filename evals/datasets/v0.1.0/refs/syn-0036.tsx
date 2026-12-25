import { Hexagon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

const columns = {
  Product: ["Features", "Integrations", "Pricing", "Changelog"],
  Company: ["About", "Careers", "Customers", "Contact"],
  Resources: ["Documentation", "Guides", "Community", "Status"],
  Legal: ["Privacy", "Terms", "Security", "Cookies"],
};

export default function Footer() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <main className="flex flex-1 items-center justify-center">
        <h1 className="text-3xl font-semibold">Thanks for reading</h1>
      </main>
      <footer className="border-t bg-muted px-12 pt-12 pb-8">
        <div className="mx-auto grid max-w-6xl gap-10">
          <div className="grid grid-cols-6 gap-8">
            <div className="col-span-2 grid content-start gap-3">
              <p className="flex items-center gap-2 font-semibold">
                <Hexagon className="size-5" aria-hidden="true" />
                Lattice
              </p>
              <p className="text-sm">Data pipelines your whole team can read.</p>
            </div>
            {Object.entries(columns).map(([title, links]) => (
              <nav key={title} aria-label={title} className="grid content-start gap-3">
                <h2 className="text-sm font-semibold">{title}</h2>
                <ul className="grid gap-2 text-sm">
                  {links.map((l) => (
                    <li key={l}>
                      <a href={`/${l.toLowerCase()}`} className="hover:underline">
                        {l}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="flex items-end gap-3">
            <div className="grid w-80 gap-2">
              <Label htmlFor="news">Get product news once a month</Label>
              <Input
                id="news"
                type="email"
                placeholder="you@example.com"
                className="bg-background"
              />
            </div>
            <Button>Subscribe</Button>
          </div>
          <Separator />
          <p className="text-sm">© 2026 Lattice Data, Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
