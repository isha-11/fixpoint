import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Search() {
  return (
    <main className="flex gap-2 p-8">
      <Input type="search" />
      <Button>Search</Button>
    </main>
  );
}
