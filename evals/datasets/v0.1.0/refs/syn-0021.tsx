import { FileImage, FileText, Folder, FolderPlus, Upload } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const rows = [
  { kind: "folder", name: "Brand assets", owner: "You", modified: "12 Jan 2026", size: "—" },
  { kind: "folder", name: "Contracts", owner: "Jonas Weber", modified: "8 Jan 2026", size: "—" },
  { kind: "doc", name: "Launch plan.pdf", owner: "You", modified: "14 Jan 2026", size: "2.4 MB" },
  {
    kind: "image",
    name: "Hero banner.png",
    owner: "Lucía Romero",
    modified: "13 Jan 2026",
    size: "5.1 MB",
  },
  {
    kind: "doc",
    name: "Budget 2026.xlsx",
    owner: "Amara Okafor",
    modified: "9 Jan 2026",
    size: "184 KB",
  },
  { kind: "image", name: "Team photo.jpg", owner: "You", modified: "2 Jan 2026", size: "3.7 MB" },
  {
    kind: "doc",
    name: "Meeting notes.docx",
    owner: "Kenji Sato",
    modified: "28 Dec 2025",
    size: "56 KB",
  },
];
const icons = { folder: Folder, doc: FileText, image: FileImage } as const;

export default function Files() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/files">My files</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/files/marketing">Marketing</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Q1 launch</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Q1 launch</h1>
          <div className="flex gap-2">
            <Button variant="outline">
              <FolderPlus aria-hidden="true" />
              New folder
            </Button>
            <Button>
              <Upload aria-hidden="true" />
              Upload
            </Button>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Last modified</TableHead>
              <TableHead className="text-right">Size</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const Icon = icons[r.kind as keyof typeof icons];
              return (
                <TableRow key={r.name}>
                  <TableCell>
                    <span className="flex items-center gap-2 font-medium">
                      <Icon className="size-4" aria-hidden="true" />
                      {r.name}
                    </span>
                  </TableCell>
                  <TableCell>{r.owner}</TableCell>
                  <TableCell>{r.modified}</TableCell>
                  <TableCell className="text-right">{r.size}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
