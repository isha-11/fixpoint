import { createShadcnAdapter } from "@fixpoint/ds-adapter";
import { describe, expect, it } from "vitest";
import {
  analyzeSource,
  classifyClass,
  classifyStyle,
  gradeComponents,
  gradeTokens,
  rawEquivalentFor,
  utilityOf,
} from "../src/index.js";

const adapter = createShadcnAdapter();
const components = await adapter.components();
const dsModules = new Set(components.map((c) => c.importPath));
const equivalents = adapter.rawEquivalents();

describe("utilityOf", () => {
  it("strips variants, important and negative markers", () => {
    expect(utilityOf("md:hover:bg-primary")).toBe("bg-primary");
    expect(utilityOf("[&>svg]:size-4")).toBe("size-4");
    expect(utilityOf("!p-4")).toBe("p-4");
    expect(utilityOf("-mt-2")).toBe("mt-2");
    expect(utilityOf("data-[state=open]:bg-accent")).toBe("bg-accent");
  });
});

describe("classifyClass", () => {
  it.each([
    ["bg-primary", { kind: "color", raw: "primary" }],
    ["bg-red-500/50", { kind: "color", raw: "red-500/50" }],
    ["text-sm", { kind: "font", raw: "sm" }],
    ["text-lg/7", { kind: "font", raw: "lg" }],
    ["text-[15px]", { kind: "font", raw: "[15px]" }],
    ["text-[#fff]", { kind: "color", raw: "[#fff]" }],
    ["text-muted-foreground", { kind: "color", raw: "muted-foreground" }],
    ["border-t-border", { kind: "color", raw: "border" }],
    ["px-4", { kind: "space", raw: "4" }],
    ["p-px", { kind: "space", raw: "px" }],
    ["w-[300px]", { kind: "space", raw: "[300px]" }],
    ["rounded", { kind: "radius", raw: "" }],
    ["rounded-tl-lg", { kind: "radius", raw: "lg" }],
    ["shadow-sm", { kind: "shadow", raw: "sm" }],
    ["shadow-primary", { kind: "color", raw: "primary" }],
    ["font-semibold", { kind: "font", raw: "semibold" }],
    ["border-[3px]", { kind: "space", raw: "[3px]" }],
    ["[color:red]", { kind: "color", raw: "[red]" }],
  ])("%s → %j", (cls, expected) => {
    expect(classifyClass(cls)).toEqual(expected);
  });

  it.each([
    "flex",
    "grid-cols-3",
    "items-center",
    "text-center",
    "border",
    "border-2",
    "border-dashed",
    "ring-2",
    "outline-none",
    "bg-cover",
    "bg-linear-to-r",
    "max-w-md",
    "w-screen-lg",
    "space-x-reverse",
    "from-10%",
    "opacity-80",
    "bg-[url(/x.png)]",
  ])("%s is not counted", (cls) => {
    expect(classifyClass(cls)).toBeNull();
  });
});

describe("classifyStyle", () => {
  it("treats React numbers as pixels and wraps values as arbitrary CSS", () => {
    expect(classifyStyle("padding", 12)).toEqual({ kind: "space", raw: "[12]" });
    expect(classifyStyle("padding", 0)).toBeNull();
    expect(classifyStyle("color", "#333")).toEqual({ kind: "color", raw: "[#333]" });
    expect(classifyStyle("padding", "12px 16px")).toEqual({ kind: "space", raw: "[12px_16px]" });
    expect(classifyStyle("width", "100%")).toBeNull();
    expect(classifyStyle("display", "flex")).toBeNull();
    expect(classifyStyle("fontWeight", 600)).toEqual({ kind: "font", raw: "[600]" });
  });

  it("only token variables pass the adapter", () => {
    const ok = (p: string, v: string | number) => {
      const c = classifyStyle(p, v);
      return c ? adapter.isTokenValue(c) : null;
    };
    expect(ok("color", "var(--primary)")).toBe(true);
    expect(ok("padding", "calc(var(--spacing) * 4)")).toBe(true);
    expect(ok("borderRadius", "var(--radius)")).toBe(true);
    expect(ok("padding", 12)).toBe(false);
    expect(ok("fontWeight", "600")).toBe(false);
    expect(ok("color", "#333")).toBe(false);
    expect(ok("color", "transparent")).toBe(true);
  });
});

describe("analyzeSource", () => {
  it("collects imports, dynamic and type imports, triple-slash references and JSX", () => {
    const f = analyzeSource(`/// <reference path="/etc/passwd" />
      import { Button as B } from "@/components/ui/button";
      import * as UI from "@/components/ui/card";
      type T = import("node:fs").Stats;
      const x = () => import("left-pad");
      export default () => <UI.Card><B variant="ghost" className={cn("p-4", ok && "bg-primary")} /><input type="checkbox" /></UI.Card>;`);
    expect(f.modules.map((m) => `${m.kind}:${m.specifier}`)).toEqual([
      "triple-slash:/etc/passwd",
      "import:@/components/ui/button",
      "import:@/components/ui/card",
      "import-type:node:fs",
      "dynamic-import:left-pad",
    ]);
    expect(f.importedNames.get("B")).toEqual({
      specifier: "@/components/ui/button",
      namespace: false,
    });
    expect(f.importedNames.get("UI")?.namespace).toBe(true);
    expect(f.jsx.map((j) => j.tag)).toEqual(["UI.Card", "B", "input"]);
    expect(f.jsx[2]?.attrs).toEqual({ type: "checkbox" });
    expect(f.classStrings.map((s) => s.text)).toEqual(["p-4", "bg-primary"]);
  });

  it("collects literal style values and cva/clsx strings once each", () => {
    const f =
      analyzeSource(`const v = cva("rounded-md px-3", { variants: { size: { sm: "h-8" } } });
      export default () => <div className={clsx("p-2", { "bg-red-500": true })} style={{ padding: 4, color: "#fff", margin: -2, width: w }} />;`);
    expect(f.classStrings.map((s) => s.text)).toEqual([
      "rounded-md px-3",
      "h-8",
      "p-2",
      "bg-red-500",
    ]);
    expect(f.styleValues.map((s) => [s.property, s.value])).toEqual([
      ["padding", 4],
      ["color", "#fff"],
      ["margin", -2],
    ]);
  });
});

describe("tokens grader", () => {
  it("scores tokenized / (tokenized + hardcoded)", () => {
    const r = gradeTokens(
      analyzeSource(`export default () => <div className="bg-primary p-4 text-[#123456] flex" />;`),
      adapter,
    );
    expect(r.applicable).toBe(true);
    expect(r.score).toBeCloseTo(2 / 3);
    expect(r.pass).toBe(false);
    expect(r.details.hardcodedValues).toEqual([
      { source: "class", value: "text-[#123456]", kind: "color", line: 1 },
    ]);
  });

  it("is not applicable when nothing is counted (ADR 0007)", () => {
    const r = gradeTokens(
      analyzeSource(`export default () => <p className="flex">x</p>;`),
      adapter,
    );
    expect(r).toMatchObject({ applicable: false, pass: true, score: null });
  });
});

describe("components grader", () => {
  it("prefers the most specific raw equivalent", () => {
    const el = (tag: string, attrs: Record<string, string | null> = {}) => ({
      tag,
      line: 1,
      attrs,
    });
    expect(rawEquivalentFor(el("input", { type: "checkbox" }), equivalents)).toBe("Checkbox");
    expect(rawEquivalentFor(el("input", { type: "email" }), equivalents)).toBe("Input");
    expect(rawEquivalentFor(el("input", { type: null }), equivalents)).toBe("Input");
    expect(rawEquivalentFor(el("div"), equivalents)).toBeNull();
    expect(rawEquivalentFor(el("Button"), equivalents)).toBeNull();
  });

  it("counts DS elements (named, aliased, namespaced) against raw equivalents", () => {
    const f = analyzeSource(`import { Button as B } from "@/components/ui/button";
      import * as T from "@/components/ui/table";
      import { Thing } from "@/components/ui/not-a-module";
      export default () => <main><B /><T.Table /><Thing /><button /><label /><div /></main>;`);
    const r = gradeComponents(f, dsModules, equivalents);
    expect(r.details).toMatchObject({ dsUsed: 2, raw: 2 });
    expect(r.score).toBe(0.5);
  });

  it("is not applicable with no DS elements and no raw equivalents", () => {
    const r = gradeComponents(
      analyzeSource(`export default () => <main><h1>Hi</h1><p>x</p></main>;`),
      dsModules,
      equivalents,
    );
    expect(r).toMatchObject({ applicable: false, score: null, pass: true });
  });
});
