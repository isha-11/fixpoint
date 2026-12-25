import { CheckCircle2, FileText, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export default function Uploads() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-muted p-10 text-foreground">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle>
            <h1 className="text-lg">Uploading 4 files</h1>
          </CardTitle>
          <CardDescription>2 of 4 complete</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-4">
            {["Brand guidelines.pdf", "Logo pack.zip"].map((f) => (
              <li key={f} className="flex items-center gap-3">
                <FileText className="size-5" aria-hidden="true" />
                <span className="flex-1 text-sm font-medium">{f}</span>
                <CheckCircle2 className="size-5" aria-label="Uploaded" />
              </li>
            ))}
            <li className="grid gap-2">
              <div className="flex items-center gap-3">
                <FileText className="size-5" aria-hidden="true" />
                <span className="flex-1 text-sm font-medium">Product video.mp4</span>
                <span className="text-sm">64%</span>
              </div>
              <Progress value={64} aria-label="Product video.mp4 upload progress" />
            </li>
            <li className="grid gap-2 rounded-lg border border-destructive p-3">
              <div className="flex items-center gap-3">
                <XCircle className="size-5 text-destructive" aria-hidden="true" />
                <span className="flex-1 text-sm font-medium">Raw footage.mov</span>
                <Button variant="outline" size="sm">
                  Retry
                </Button>
              </div>
              <p className="text-sm text-destructive">File is larger than the 2 GB limit.</p>
            </li>
          </ul>
        </CardContent>
      </Card>
    </main>
  );
}
