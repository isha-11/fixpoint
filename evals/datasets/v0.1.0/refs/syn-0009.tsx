import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";

export default function TwoFactor() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle>
            <h1 className="text-xl">Check your phone</h1>
          </CardTitle>
          <CardDescription>Enter the 6-digit code we sent to +44 •••• ••• 482.</CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <InputOTP maxLength={6} aria-label="Verification code">
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
            </InputOTPGroup>
            <InputOTPSeparator />
            <InputOTPGroup>
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </CardContent>
        <CardFooter className="grid gap-3">
          <Button className="w-full">Verify</Button>
          <p className="text-center text-sm text-muted-foreground">
            Didn't get it?{" "}
            <a href="/resend" className="font-medium text-foreground underline underline-offset-4">
              Resend code
            </a>
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}
