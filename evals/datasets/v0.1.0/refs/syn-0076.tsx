import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function OrderConfirmed() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-md justify-items-center gap-6 text-center">
        <CircleCheck className="size-16" aria-hidden="true" />
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Thank you for your order</h1>
          <p className="text-muted-foreground">
            Order #10489 is confirmed. We sent the receipt to ana.silva@example.com.
          </p>
        </div>
        <Card className="w-full">
          <CardContent className="grid gap-3 text-left text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Estimated delivery</span>
              <span className="font-medium">Tue 20 – Wed 21 Jan</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping to</span>
              <span className="font-medium">Lisboa, Portugal</span>
            </div>
            <Separator />
            <div className="flex justify-between text-base">
              <span className="font-medium">Total paid</span>
              <span className="font-semibold">€92.40</span>
            </div>
          </CardContent>
        </Card>
        <div className="flex gap-3">
          <Button>Track order</Button>
          <Button variant="outline">Continue shopping</Button>
        </div>
      </div>
    </main>
  );
}
