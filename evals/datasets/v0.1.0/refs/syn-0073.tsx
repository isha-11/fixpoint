import { Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

export default function NoResults() {
  return (
    <main className="min-h-screen bg-background px-10 py-8 text-foreground">
      <div className="mx-auto grid max-w-3xl gap-8">
        <h1 className="text-2xl font-semibold">Search</h1>
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Search documents"
            defaultValue="quarterly okr template 2019"
          />
        </InputGroup>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchX aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No results for “quarterly okr template 2019”</EmptyTitle>
            <EmptyDescription>
              Check the spelling, try fewer words, or search all workspaces instead of this one.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row justify-center">
            <Button variant="outline">Search all workspaces</Button>
            <Button>Clear search</Button>
          </EmptyContent>
        </Empty>
      </div>
    </main>
  );
}
