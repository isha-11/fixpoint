import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export default function Survey() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">How are we doing?</h1>
          </CardTitle>
          <CardDescription>
            How likely are you to recommend Fieldnote to a friend or colleague?
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="grid gap-2">
            <ToggleGroup
              type="single"
              variant="outline"
              defaultValue="4"
              aria-label="Likelihood to recommend, 1 to 5"
              className="w-full"
            >
              {["1", "2", "3", "4", "5"].map((n) => (
                <ToggleGroupItem key={n} value={n} className="flex-1">
                  {n}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Not likely</span>
              <span>Very likely</span>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="comment">What could we do better? (optional)</Label>
            <Textarea id="comment" rows={4} />
          </div>
        </CardContent>
        <CardFooter className="justify-end">
          <Button>Submit</Button>
        </CardFooter>
      </Card>
    </main>
  );
}
