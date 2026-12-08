import { type ChangeEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CounterProps {
  label: string;
  step?: number;
}

function Counter({ label, step = 1 }: CounterProps) {
  const [count, setCount] = useState<number>(0);
  return (
    <div className="flex items-center gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Button variant="outline" onClick={() => setCount((c) => c + step)}>
        Add {step}
      </Button>
      <output className="font-mono">{count}</output>
    </div>
  );
}

export default function Settings() {
  const [name, setName] = useState("");
  const onChange = (e: ChangeEvent<HTMLInputElement>) => setName(e.target.value);
  return (
    <main className="mx-auto grid max-w-md gap-6 p-8">
      <div className="grid gap-2">
        <Label htmlFor="name">Display name</Label>
        <Input id="name" value={name} onChange={onChange} />
      </div>
      <Counter label="Seats" step={5} />
    </main>
  );
}
