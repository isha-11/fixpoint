import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  [
    "Can I try it before I pay?",
    "Yes. Every plan starts with a 14-day free trial with all features enabled. No card is required to start, and you can cancel at any time.",
  ],
  ["How does billing work for guests?", "Guests are free and do not count towards your seats."],
  ["Can I import from other tools?", "We import from most popular docs and task tools."],
  ["Where is my data stored?", "In the EU by default, with a US region on request."],
  ["Do you offer discounts for non-profits?", "Yes, registered non-profits get 50% off any plan."],
  ["How do I cancel?", "From billing settings, in two clicks, at any time."],
];

export default function Faq() {
  return (
    <main className="min-h-screen bg-background px-12 py-16 text-foreground">
      <div className="mx-auto grid max-w-5xl grid-cols-5 gap-12">
        <div className="col-span-2 grid content-start gap-3">
          <h1 className="text-4xl font-semibold tracking-tight">Frequently asked questions</h1>
          <p className="text-muted-foreground">
            Can't find what you are looking for?{" "}
            <a href="/contact" className="font-medium text-foreground underline underline-offset-4">
              Contact support
            </a>
            .
          </p>
        </div>
        <Accordion type="single" collapsible defaultValue="q0" className="col-span-3">
          {faqs.map(([q, a], i) => (
            <AccordionItem key={q} value={`q${i}`}>
              <AccordionTrigger className="text-base">{q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </main>
  );
}
