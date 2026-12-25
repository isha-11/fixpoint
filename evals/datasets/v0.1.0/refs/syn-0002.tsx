import { Clock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export default function Contact() {
  return (
    <main className="min-h-screen bg-background px-12 py-16 text-foreground">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-12">
        <section className="grid content-start gap-6">
          <h1 className="text-4xl font-semibold tracking-tight">Get in touch</h1>
          <p className="text-lg text-muted-foreground">
            Questions about billing, accounts or the API? Our support team answers every message.
          </p>
          <div className="grid gap-3 text-sm">
            <p className="flex items-center gap-2">
              <Mail className="size-4" aria-hidden="true" />
              support@example.com
            </p>
            <p className="flex items-center gap-2">
              <Clock className="size-4" aria-hidden="true" />
              Monday to Friday, 9:00–17:00 CET
            </p>
          </div>
        </section>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Send us a message</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" autoComplete="name" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="topic">Topic</Label>
              <Select defaultValue="billing">
                <SelectTrigger id="topic" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="billing">Billing</SelectItem>
                  <SelectItem value="account">Account</SelectItem>
                  <SelectItem value="api">API</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="message">Message</Label>
              <Textarea id="message" rows={6} placeholder="How can we help?" />
            </div>
          </CardContent>
          <CardFooter className="justify-end">
            <Button>Send message</Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
