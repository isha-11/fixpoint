import { Button } from "@/components/ui/button";

export default function Hero() {
  const title: number = "Welcome";
  return (
    <main className="p-10">
      <h1 className="text-4xl font-bold">{title}</h1>
      <Button>Start</Button>
    </main>
  );
}
