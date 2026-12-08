import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function Contact() {
  return (
    <main className="mx-auto grid max-w-md gap-4 p-8">
      <h1 className="text-2xl font-semibold">Contact us</h1>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="message">Message</Label>
        <Textarea id="message" />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="copy" />
        <Label htmlFor="copy">Send me a copy</Label>
      </div>
      <Button>Send</Button>
    </main>
  );
}
