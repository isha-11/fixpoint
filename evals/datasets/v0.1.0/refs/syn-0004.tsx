import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function Profile() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Profile</h1>
          </CardTitle>
          <CardDescription>This is how others will see you on the site.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="flex items-center gap-4">
            <Avatar className="size-16">
              <AvatarFallback className="text-lg text-foreground">MK</AvatarFallback>
            </Avatar>
            <Button variant="outline" size="sm">
              Change photo
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="display">Display name</Label>
              <Input id="display" defaultValue="Maya Kowalski" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="username">Username</Label>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupText>example.com/</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput id="username" defaultValue="maya" />
              </InputGroup>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              rows={4}
              aria-describedby="bio-hint"
              defaultValue="Product designer in Kraków. I like type, trains and tea."
            />
            <p id="bio-hint" className="text-sm text-muted-foreground">
              56 of 160 characters
            </p>
          </div>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button variant="ghost">Cancel</Button>
          <Button>Save changes</Button>
        </CardFooter>
      </Card>
    </main>
  );
}
