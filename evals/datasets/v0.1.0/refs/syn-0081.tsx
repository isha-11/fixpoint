import { Separator } from "@/components/ui/separator";

const toc = [
  "Why calm matters",
  "Removing red badges",
  "Fewer, better notifications",
  "What we measured",
];

export default function Article() {
  return (
    <div className="min-h-screen bg-background px-12 py-12 text-foreground">
      <div className="mx-auto grid max-w-5xl grid-cols-4 gap-12">
        <article className="col-span-3 grid content-start gap-5">
          <p className="text-sm font-medium text-muted-foreground">Design · 6 min read</p>
          <h1 className="text-4xl font-semibold tracking-tight">Designing for calm</h1>
          <p className="text-sm">
            By <span className="font-medium">Chloé Martin</span> · 2 January 2026
          </p>
          <Separator />
          <p className="leading-7">
            Most productivity tools compete for attention. Every badge, banner and unread count is a
            small request to stop what you are doing. Last year we asked a simple question: what
            would happen if we stopped asking?
          </p>
          <h2 id="why" className="text-2xl font-semibold">
            Why calm matters
          </h2>
          <p className="leading-7">
            Interruptions are expensive. Research on knowledge work suggests it can take more than
            twenty minutes to return to a task after a switch. Multiply that across a team and a
            busy notification feed becomes a real cost.
          </p>
          <p className="leading-7">
            We started by listing every place the product asked for attention, and sorted each one
            into needed now, needed later and not needed at all.
          </p>
        </article>
        <aside className="sticky top-12 self-start">
          <nav aria-label="On this page" className="grid gap-3 border-l pl-4">
            <p className="text-sm font-semibold">On this page</p>
            <ul className="grid gap-2 text-sm">
              {toc.map((t, i) => (
                <li key={t}>
                  <a href={`#s${i}`} className={i === 0 ? "font-medium" : "text-muted-foreground"}>
                    {t}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </div>
  );
}
