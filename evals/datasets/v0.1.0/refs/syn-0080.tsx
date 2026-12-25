import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function PaymentFailed() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-background px-6 pt-20 pb-8 text-center text-foreground">
      <TriangleAlert className="size-16 text-destructive" aria-hidden="true" />
      <h1 className="mt-6 text-2xl font-semibold">Payment declined</h1>
      <p className="mt-3 text-muted-foreground">
        Your bank declined the card ending in 4242. No money was taken. Check the card details or
        try a different payment method.
      </p>
      <Card className="mt-8 w-full">
        <CardContent className="flex justify-between text-sm">
          <span className="text-muted-foreground">Amount</span>
          <span className="font-semibold">€92.40</span>
        </CardContent>
      </Card>
      <div className="mt-auto grid w-full gap-3">
        <Button size="lg" className="w-full">
          Try again
        </Button>
        <Button size="lg" variant="outline" className="w-full">
          Use another payment method
        </Button>
      </div>
    </main>
  );
}
