import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function PlanCard() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-8">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Team plan</CardTitle>
          <CardDescription>For groups of up to ten people.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-2">
          <span className="text-2xl font-semibold">$29</span>
          <Badge variant="secondary">Popular</Badge>
        </CardContent>
        <CardFooter>
          <Button className="w-full">Choose plan</Button>
        </CardFooter>
      </Card>
    </main>
  );
}
