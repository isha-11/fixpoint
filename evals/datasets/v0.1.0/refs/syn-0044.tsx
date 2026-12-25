import { Star } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

const quotes = [
  {
    text: "We replaced three tools with Fieldnote and our planning meetings got half as long.",
    name: "Hannah Fischer",
    role: "Head of Product, Brightline",
    initials: "HF",
  },
  {
    text: "The first workspace tool our engineers actually like opening in the morning.",
    name: "Omar Haddad",
    role: "CTO, Sandbar Health",
    initials: "OH",
  },
  {
    text: "Onboarding new clients used to take a week. Now it takes a single shared link.",
    name: "Chloé Martin",
    role: "Founder, Atelier Nord",
    initials: "CM",
  },
];

export default function Testimonials() {
  return (
    <main className="min-h-screen bg-muted px-10 py-20 text-foreground">
      <div className="mx-auto grid max-w-5xl gap-12">
        <h1 className="text-center text-4xl font-semibold tracking-tight">Loved by busy teams</h1>
        <div className="grid grid-cols-3 gap-6">
          {quotes.map((q) => (
            <Card key={q.name}>
              <CardContent className="grid gap-4">
                <p className="flex gap-1" role="img" aria-label="5 out of 5 stars">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className="size-4 fill-current" aria-hidden="true" />
                  ))}
                </p>
                <blockquote className="text-lg">“{q.text}”</blockquote>
              </CardContent>
              <CardFooter className="gap-3">
                <Avatar>
                  <AvatarFallback className="text-foreground">{q.initials}</AvatarFallback>
                </Avatar>
                <div className="grid text-sm">
                  <span className="font-medium">{q.name}</span>
                  <span className="text-muted-foreground">{q.role}</span>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
