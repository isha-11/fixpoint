import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const groups: [string, string[]][] = [
  ["Getting started", ["Introduction", "Installation", "Quick start"]],
  ["Core concepts", ["Models", "Sources", "Tests", "Lineage"]],
  ["Reference", ["CLI", "Configuration", "API"]],
];
const anchors = ["Prerequisites", "Install the CLI", "Verify the install", "Next steps"];

export default function Docs() {
  return (
    <div className="grid min-h-screen grid-cols-5 bg-background text-foreground">
      <nav aria-label="Documentation" className="border-r px-6 py-8">
        {groups.map(([title, links]) => (
          <div key={title} className="mb-6 grid gap-2">
            <h2 className="text-sm font-semibold">{title}</h2>
            <ul className="grid gap-1 text-sm">
              {links.map((l) => (
                <li key={l}>
                  <a
                    href={`/docs/${l.toLowerCase().replace(" ", "-")}`}
                    aria-current={l === "Installation" ? "page" : undefined}
                    className={l === "Installation" ? "font-medium" : "text-muted-foreground"}
                  >
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <main className="col-span-3 grid content-start gap-5 px-10 py-8">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/docs">Docs</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Installation</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="text-3xl font-semibold tracking-tight">Installation</h1>
        <p className="leading-7">
          The Lattice CLI runs on macOS, Linux and Windows. You need Node.js 22 or later and access
          to a supported warehouse.
        </p>
        <h2 id="install" className="text-xl font-semibold">
          Install the CLI
        </h2>
        <pre className="overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <code>npm install --global @lattice/cli{"\n"}lattice --version</code>
        </pre>
        <p className="leading-7">
          The second command prints the installed version. If it does not, check that the global npm
          folder is on your PATH.
        </p>
      </main>
      <aside className="px-6 py-8">
        <nav aria-label="On this page" className="grid gap-2">
          <h2 className="text-sm font-semibold">On this page</h2>
          <ul className="grid gap-2 text-sm">
            {anchors.map((a) => (
              <li key={a}>
                <a
                  href={`#${a.toLowerCase().replaceAll(" ", "-")}`}
                  className="text-muted-foreground"
                >
                  {a}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </div>
  );
}
