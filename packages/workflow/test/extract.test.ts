import { describe, expect, it } from "vitest";
import { extractTsx } from "../src/extract.js";

describe("extractTsx", () => {
  it("extracts TSX from a tsx fenced code block", () => {
    const raw = [
      "Here is your component:",
      "```tsx",
      'import { Button } from "@/components/ui/button";',
      "",
      "export default function Page() {",
      "  return <Button>Click</Button>;",
      "}",
      "```",
      "Let me know if you want changes.",
    ].join("\n");

    expect(extractTsx(raw)).toBe(
      [
        'import { Button } from "@/components/ui/button";',
        "",
        "export default function Page() {",
        "  return <Button>Click</Button>;",
        "}",
      ].join("\n"),
    );
  });

  it("extracts from an unlabeled fenced code block", () => {
    const raw = [
      "```",
      "export default function Simple() {",
      "  return <main>Hello</main>;",
      "}",
      "```",
    ].join("\n");

    expect(extractTsx(raw)).toBe(
      ["export default function Simple() {", "  return <main>Hello</main>;", "}"].join("\n"),
    );
  });

  it("prefers the block containing export default when multiple blocks exist", () => {
    const raw = [
      "First install or note the types:",
      "```ts",
      "interface Props { title: string; subtitle: string; description: string; }",
      "```",
      "",
      "Now the component:",
      "```tsx",
      "export default function Card() {",
      "  return <main>Hi</main>;",
      "}",
      "```",
    ].join("\n");

    expect(extractTsx(raw)).toBe(
      ["export default function Card() {", "  return <main>Hi</main>;", "}"].join("\n"),
    );
  });

  it("prefers the largest preferred block when none contain export default", () => {
    const raw = [
      "```bash",
      "pnpm add lucide-react",
      "```",
      "```tsx",
      "const a = 1;",
      "```",
      "```tsx",
      "function BiggerComponent() {",
      "  return <main>Longer snippet</main>;",
      "}",
      "```",
    ].join("\n");

    expect(extractTsx(raw)).toBe(
      ["function BiggerComponent() {", "  return <main>Longer snippet</main>;", "}"].join("\n"),
    );
  });

  it("returns trimmed raw TSX when there are no fences", () => {
    const raw = [
      "  ",
      'import { Button } from "@/components/ui/button";',
      "export default function Raw() {",
      "  return <Button>Go</Button>;",
      "}",
      "  ",
    ].join("\n");

    expect(extractTsx(raw)).toBe(
      [
        'import { Button } from "@/components/ui/button";',
        "export default function Raw() {",
        "  return <Button>Go</Button>;",
        "}",
      ].join("\n"),
    );
  });

  it("strips obvious leading prose before module code when unfenced", () => {
    const raw = [
      "Sure! Here is the requested component:",
      "",
      'import { Button } from "@/components/ui/button";',
      "export default function Unfenced() {",
      "  return <Button>OK</Button>;",
      "}",
    ].join("\n");

    expect(extractTsx(raw)).toBe(
      [
        'import { Button } from "@/components/ui/button";',
        "export default function Unfenced() {",
        "  return <Button>OK</Button>;",
        "}",
      ].join("\n"),
    );
  });
});
