import { Search } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

const contacts: Record<string, [string, string][]> = {
  A: [
    ["Ana Silva", "+351 912 345 678"],
    ["Arjun Mehta", "+44 7700 900123"],
  ],
  B: [["Beatriz Lopes", "+351 936 222 101"]],
  C: [
    ["Carlos Pereira", "+351 918 004 552"],
    ["Chloé Martin", "+33 6 12 34 56 78"],
  ],
  D: [
    ["Daniel Kim", "+1 415 555 0142"],
    ["Diana Costa", "+351 961 770 310"],
  ],
};

export default function Contacts() {
  return (
    <main className="min-h-screen bg-background px-4 pt-10 text-foreground">
      <h1 className="mb-4 text-3xl font-bold">Contacts</h1>
      <InputGroup className="mb-4">
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput aria-label="Search contacts" placeholder="Search" />
      </InputGroup>
      {Object.entries(contacts).map(([letter, list]) => (
        <section key={letter} aria-label={`Contacts starting with ${letter}`}>
          <h2 className="border-b py-1 text-sm font-semibold">{letter}</h2>
          <ul>
            {list.map(([name, phone]) => (
              <li key={name} className="flex items-center gap-3 py-2.5">
                <Avatar>
                  <AvatarFallback className="text-foreground">
                    {name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <span className="grid">
                  <span className="font-medium">{name}</span>
                  <span className="text-sm text-muted-foreground">{phone}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
