const stats = [
  ["12,000+", "teams use Fieldnote every day"],
  ["4.8 / 5", "average rating on review sites"],
  ["99.99%", "uptime over the last 12 months"],
  ["38%", "fewer meetings, on average"],
];
const customers = [
  "Brightline",
  "Sandbar Health",
  "Atelier Nord",
  "Kestrel Labs",
  "Oakmere",
  "Polaris Bank",
];

export default function SocialProof() {
  return (
    <main className="flex min-h-screen items-center bg-background px-10 text-foreground">
      <div className="mx-auto grid w-full max-w-6xl gap-16">
        <h1 className="text-center text-3xl font-semibold tracking-tight">
          Teams get more done with Fieldnote
        </h1>
        <dl className="grid grid-cols-4 gap-8 text-center">
          {stats.map(([n, label]) => (
            <div key={label} className="grid gap-2">
              <dt className="order-2 text-muted-foreground">{label}</dt>
              <dd className="order-1 text-5xl font-semibold tracking-tight">{n}</dd>
            </div>
          ))}
        </dl>
        <section aria-labelledby="customers" className="grid gap-6 border-t pt-10">
          <h2 id="customers" className="text-center text-sm font-medium text-muted-foreground">
            Trusted by teams at
          </h2>
          <ul className="flex items-center justify-between">
            {customers.map((c) => (
              <li key={c} className="text-xl font-bold tracking-tight">
                {c}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
