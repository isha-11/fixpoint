import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Row() {
  return (
    <main className="p-8">
      <div className="flex items-center justify-between rounded-md border p-3">
        <span>report.pdf</span>
        <Button variant="ghost" size="icon">
          <Trash2 />
        </Button>
      </div>
    </main>
  );
}
