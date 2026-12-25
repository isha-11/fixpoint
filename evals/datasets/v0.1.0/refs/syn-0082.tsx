import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const nav = ["Overview", "Reports", "Customers", "Invoices", "Settings"];
const related = ["Exporting reports", "Scheduling emails", "Sharing dashboards", "API access"];

export default function FiveRegions() {
  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr_auto] bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-8 py-4">
        <p className="font-semibold">Ledgerly</p>
        <Button size="sm">New report</Button>
      </header>
      <div className="grid grid-cols-5">
        <nav aria-label="Sections" className="border-r p-6">
          <ul className="grid gap-2 text-sm">
            {nav.map((n, i) => (
              <li key={n}>
                <a
                  href={`/${n.toLowerCase()}`}
                  aria-current={i === 1 ? "page" : undefined}
                  className={i === 1 ? "font-semibold" : ""}
                >
                  {n}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main className="col-span-3 grid content-start gap-6 p-8">
          <h1 className="text-2xl font-semibold">Reports</h1>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Monthly revenue</h2>
              </CardTitle>
              <CardDescription>Updated every night at 02:00 UTC.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm">
              Revenue by product line, region and plan for the last 12 months.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Churn by cohort</h2>
              </CardTitle>
              <CardDescription>Updated weekly on Mondays.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm">
              Retention curves for each signup month since 2024.
            </CardContent>
          </Card>
        </main>
        <aside aria-labelledby="rel" className="border-l p-6">
          <h2 id="rel" className="mb-3 text-sm font-semibold">
            Related help
          </h2>
          <ul className="grid gap-2 text-sm">
            {related.map((r) => (
              <li key={r}>
                <a href="/help" className="underline underline-offset-4">
                  {r}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      <footer className="border-t px-8 py-4 text-sm">© 2026 Ledgerly · Privacy · Terms</footer>
    </div>
  );
}
