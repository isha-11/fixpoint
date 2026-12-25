import { Button } from "@/components/ui/button";

const photos: [string, string][] = [
  ["Harbour at dawn", "h-48"],
  ["Tiled facade, Alfama", "h-32"],
  ["Tram 28", "h-40"],
  ["Market stall", "h-28"],
  ["Cliffs at Sagres", "h-32"],
  ["Cork forest", "h-48"],
  ["Night ferry", "h-28"],
  ["Azulejo detail", "h-40"],
];

export default function Gallery() {
  return (
    <main className="min-h-screen bg-background px-10 py-8 text-foreground">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Portugal, winter 2025</h1>
        <div className="flex gap-2">
          <Button size="sm">All</Button>
          <Button size="sm" variant="outline">
            Cities
          </Button>
          <Button size="sm" variant="outline">
            Coast
          </Button>
        </div>
      </div>
      <ul className="columns-4 gap-4">
        {photos.map(([caption, h]) => (
          <li key={caption} className="mb-4 break-inside-avoid">
            <figure className="grid gap-2">
              <div className={`rounded-lg bg-muted ${h}`} aria-hidden="true" />
              <figcaption className="text-sm">{caption}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </main>
  );
}
