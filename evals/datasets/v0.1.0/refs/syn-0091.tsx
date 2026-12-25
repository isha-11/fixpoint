import { ListMusic, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const playlists = ["Morning focus", "Long run", "Sunday kitchen", "Night drive", "Liked songs"];
const tracks = [
  ["Low Tide", "1,204,331", "3:41"],
  ["Paper Boats", "982,410", "4:02"],
  ["Salt Air", "1,577,020", "3:18"],
  ["Lantern", "640,215", "5:10"],
  ["Undertow", "811,904", "3:55"],
  ["Harbour Lights", "455,630", "4:27"],
];

export default function Library() {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <nav aria-label="Playlists" className="w-60 border-r p-5">
        <p className="mb-4 flex items-center gap-2 font-semibold">
          <ListMusic className="size-5" aria-hidden="true" />
          Your library
        </p>
        <ul className="grid gap-1 text-sm">
          {playlists.map((p) => (
            <li key={p}>
              <a href="/playlist" className="block rounded-md px-2 py-1.5 hover:bg-accent">
                {p}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <main className="flex-1 p-8">
        <header className="mb-8 flex items-end gap-6">
          <div className="size-44 rounded-lg bg-muted" aria-hidden="true" />
          <div className="grid gap-2">
            <p className="text-sm font-medium">Album · 2025</p>
            <h1 className="text-5xl font-bold tracking-tight">Coastal Hours</h1>
            <p>The Quiet Ferries · 6 songs, 24 min</p>
            <div>
              <Button size="lg" className="rounded-full">
                <Play aria-hidden="true" />
                Play
              </Button>
            </div>
          </div>
        </header>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="text-right">Plays</TableHead>
              <TableHead className="text-right">Duration</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tracks.map(([title, plays, dur], i) => (
              <TableRow key={title}>
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{title}</TableCell>
                <TableCell className="text-right">{plays}</TableCell>
                <TableCell className="text-right">{dur}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </main>
    </div>
  );
}
