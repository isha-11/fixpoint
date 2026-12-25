import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-lg justify-items-center gap-6 text-center">
        <p className="text-8xl font-bold tracking-tighter">404</p>
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold">We can't find that page</h1>
          <p className="text-muted-foreground">
            It may have moved, or the link might be broken. Try searching instead.
          </p>
        </div>
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput aria-label="Search the site" placeholder="Search the site" />
        </InputGroup>
        <div className="flex gap-3">
          <Button asChild>
            <a href="/">Back to home</a>
          </Button>
          <Button variant="outline" asChild>
            <a href="/help">Visit the help centre</a>
          </Button>
        </div>
      </div>
    </main>
  );
}
