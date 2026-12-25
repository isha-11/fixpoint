import { Calculator, Calendar, CreditCard, FileText, Settings, User } from "lucide-react";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";

export default function Palette() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="grid gap-4 p-10" aria-hidden="true">
        <div className="h-8 w-48 rounded-md bg-muted" />
        <div className="h-4 w-96 rounded-md bg-muted" />
        <div className="h-64 rounded-xl bg-muted" />
      </main>
      <div className="fixed inset-0 flex items-start justify-center bg-foreground/50 pt-32">
        <section aria-label="Command palette" className="w-full max-w-lg">
          <Command className="rounded-xl border shadow-lg">
            <CommandInput placeholder="Type a command or search…" />
            <CommandList>
              <CommandGroup heading="Suggestions">
                <CommandItem>
                  <Calendar aria-hidden="true" />
                  Open calendar
                </CommandItem>
                <CommandItem>
                  <FileText aria-hidden="true" />
                  New document
                </CommandItem>
                <CommandItem>
                  <Calculator aria-hidden="true" />
                  Calculator
                </CommandItem>
              </CommandGroup>
              <CommandGroup heading="Settings">
                <CommandItem>
                  <User aria-hidden="true" />
                  Profile
                  <CommandShortcut>Ctrl P</CommandShortcut>
                </CommandItem>
                <CommandItem>
                  <CreditCard aria-hidden="true" />
                  Billing
                  <CommandShortcut>Ctrl B</CommandShortcut>
                </CommandItem>
                <CommandItem>
                  <Settings aria-hidden="true" />
                  Settings
                  <CommandShortcut>Ctrl ,</CommandShortcut>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </section>
      </div>
    </div>
  );
}
