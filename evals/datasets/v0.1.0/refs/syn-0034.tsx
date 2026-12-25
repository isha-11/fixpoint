import { BookOpen, GitFork, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Repository() {
  return (
    <main className="min-h-screen bg-background px-12 py-8 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6">
        <header className="flex items-start justify-between">
          <div className="grid gap-1">
            <h1 className="text-2xl font-semibold">
              lattice / <span className="font-bold">pipeline-core</span>
            </h1>
            <p className="text-muted-foreground">
              Incremental SQL transformations with column-level lineage.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Star aria-hidden="true" />
              Star 1.2k
            </Button>
            <Button variant="outline" size="sm">
              <GitFork aria-hidden="true" />
              Fork 87
            </Button>
          </div>
        </header>
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="issues">
              Issues <Badge variant="secondary">24</Badge>
            </TabsTrigger>
            <TabsTrigger value="pulls">
              Pull requests <Badge variant="secondary">6</Badge>
            </TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="pt-4">
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2 className="flex items-center gap-2">
                    <BookOpen className="size-4" aria-hidden="true" />
                    README.md
                  </h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm">
                <p>
                  pipeline-core compiles SQL models into a dependency graph and runs only what
                  changed since the last run.
                </p>
                <h3 className="text-base font-semibold">Features</h3>
                <ul className="grid list-disc gap-1 pl-5">
                  <li>Incremental builds keyed on content hashes</li>
                  <li>Column-level lineage across models</li>
                  <li>Tests and freshness checks as first-class models</li>
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
