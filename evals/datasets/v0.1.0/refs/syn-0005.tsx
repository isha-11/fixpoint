import { ArrowLeft } from "lucide-react";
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
import { Label } from "@/components/ui/label";

export default function ForgotPassword() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Forgot your password?</h1>
          </CardTitle>
          <CardDescription>
            Enter the email you signed up with and we will send you a link to reset it.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" />
        </CardContent>
        <CardFooter className="grid gap-4">
          <Button className="w-full">Send reset link</Button>
          <Button variant="link" asChild>
            <a href="/sign-in">
              <ArrowLeft aria-hidden="true" />
              Back to sign in
            </a>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
