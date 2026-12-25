import { Pencil, Share2 } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const tabs = ["General", "Members", "Integrations", "Danger zone"];

export default function ProjectSettings() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="grid gap-4 border-b px-10 pt-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Northwind</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/projects">Projects</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Website relaunch</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Website relaunch</h1>
          <div className="flex gap-2">
            <Button variant="outline">
              <Pencil aria-hidden="true" />
              Edit
            </Button>
            <Button>
              <Share2 aria-hidden="true" />
              Share
            </Button>
          </div>
        </div>
        <nav aria-label="Project settings">
          <ul className="flex gap-6">
            {tabs.map((t, i) => (
              <li key={t}>
                <a
                  href={`#${t.toLowerCase().replace(" ", "-")}`}
                  aria-current={i === 0 ? "page" : undefined}
                  className={cn(
                    "-mb-px block border-b-2 border-transparent pb-3 text-sm font-medium",
                    i === 0 ? "border-primary text-foreground" : "text-muted-foreground",
                  )}
                >
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="grid max-w-xl gap-5 px-10 py-8">
        <div className="grid gap-2">
          <Label htmlFor="name">Project name</Label>
          <Input id="name" defaultValue="Website relaunch" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="slug">URL slug</Label>
          <Input id="slug" defaultValue="website-relaunch" />
        </div>
        <div>
          <Button>Save</Button>
        </div>
      </main>
    </div>
  );
}
