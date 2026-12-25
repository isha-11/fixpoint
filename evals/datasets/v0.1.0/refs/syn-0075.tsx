import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export default function SignUpErrors() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">Create your account</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Please fix 2 errors</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                <li>
                  <a href="#email" className="text-destructive underline">
                    Email is already registered
                  </a>
                </li>
                <li>
                  <a href="#password" className="text-destructive underline">
                    Password is too short
                  </a>
                </li>
              </ul>
            </AlertDescription>
          </Alert>
          <Field>
            <FieldLabel htmlFor="name">Full name</FieldLabel>
            <Input id="name" defaultValue="Ana Silva" />
          </Field>
          <Field data-invalid="true">
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              defaultValue="ana@example.com"
              aria-invalid="true"
              aria-describedby="email-error"
            />
            <FieldError id="email-error">
              This email is already registered. Sign in instead?
            </FieldError>
          </Field>
          <Field data-invalid="true">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              type="password"
              defaultValue="abc123"
              aria-invalid="true"
              aria-describedby="password-error"
            />
            <FieldError id="password-error">Use at least 12 characters.</FieldError>
          </Field>
        </CardContent>
        <CardFooter>
          <Button className="w-full">Create account</Button>
        </CardFooter>
      </Card>
    </main>
  );
}
