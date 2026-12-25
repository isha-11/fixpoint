import { AlertCircle, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Billing() {
  return (
    <main className="min-h-screen bg-background p-10 text-foreground">
      <div className="mx-auto grid max-w-3xl gap-5">
        <h1 className="text-2xl font-semibold">Billing</h1>
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Your last payment failed</AlertTitle>
          <AlertDescription>
            <p className="text-destructive">
              We couldn't charge the card ending in 4242 on 12 January. Update it by 26 January to
              keep your workspace active.
            </p>
            <Button variant="destructive" size="sm" className="mt-2">
              Update card
            </Button>
          </AlertDescription>
        </Alert>
        <Alert>
          <Info aria-hidden="true" />
          <AlertTitle>Prices change on 1 March</AlertTitle>
          <AlertDescription>
            The Team plan moves from $12 to $14 per user per month. Your next invoice shows the new
            price.
          </AlertDescription>
        </Alert>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Team plan</h2>
            </CardTitle>
            <CardDescription>12 seats · billed monthly</CardDescription>
            <CardAction>
              <Badge variant="outline">Payment overdue</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <p>
              <span className="text-3xl font-semibold">$144</span>
              <span className="text-muted-foreground"> / month</span>
            </p>
            <Button variant="outline">Change plan</Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
