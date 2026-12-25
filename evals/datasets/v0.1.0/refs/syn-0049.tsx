import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const posts = [
  {
    tag: "Product",
    title: "Introducing real-time collaboration",
    excerpt: "Edit the same page with your team and see every cursor, without the merge conflicts.",
    date: "14 Jan 2026",
    read: "4 min",
  },
  {
    tag: "Engineering",
    title: "How we cut search latency by 70%",
    excerpt: "A tour of the indexing changes behind our faster search, with benchmarks.",
    date: "8 Jan 2026",
    read: "9 min",
  },
  {
    tag: "Design",
    title: "Designing for calm",
    excerpt: "Why we removed red badges, infinite feeds and most of our notifications.",
    date: "2 Jan 2026",
    read: "6 min",
  },
];

export default function Blog() {
  return (
    <main className="min-h-screen bg-background px-10 py-12 text-foreground">
      <Tabs defaultValue="all" className="mx-auto grid max-w-6xl gap-8">
        <div className="flex items-end justify-between">
          <h1 className="text-4xl font-semibold tracking-tight">Blog</h1>
          <TabsList aria-label="Filter by category">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="product">Product</TabsTrigger>
            <TabsTrigger value="engineering">Engineering</TabsTrigger>
            <TabsTrigger value="design">Design</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="all" className="grid grid-cols-3 gap-6">
          {posts.map((p) => (
            <Card key={p.title} className="overflow-hidden pt-0">
              <div className="aspect-video bg-muted" aria-hidden="true" />
              <CardHeader className="gap-3">
                <Badge variant="secondary">{p.tag}</Badge>
                <CardTitle>
                  <h2 className="text-lg">
                    <a href="/blog/post">{p.title}</a>
                  </h2>
                </CardTitle>
                <CardDescription>{p.excerpt}</CardDescription>
              </CardHeader>
              <CardContent />
              <CardFooter className="text-sm text-muted-foreground">
                {p.date} · {p.read} read
              </CardFooter>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </main>
  );
}
