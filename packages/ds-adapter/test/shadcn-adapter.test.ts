import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { generateAll } from "../scripts/generate.js";
import { validateDtcg } from "../src/dtcg/validate.js";
import { createShadcnAdapter, GENERATED_DIR, readSnapshot } from "../src/shadcn/adapter.js";
import { loadShadcnTheme, VENDOR_DIR } from "../src/shadcn/theme.js";
import type { ComponentSpec, DesignSystemAdapter } from "../src/types.js";

let adapter: DesignSystemAdapter;
let components: ComponentSpec[];
const byName = (n: string) => components.find((c) => c.name === n);

beforeAll(async () => {
  adapter = createShadcnAdapter();
  components = await adapter.components();
});

describe("vendored snapshot", () => {
  it("every vendored file matches its recorded sha256", () => {
    const snap = readSnapshot();
    expect(Object.keys(snap.files).length).toBeGreaterThan(0);
    for (const [path, hash] of Object.entries(snap.files)) {
      const bytes = readFileSync(new URL(path, VENDOR_DIR), "utf8");
      expect(createHash("sha256").update(bytes).digest("hex"), path).toBe(hash);
    }
  });

  it("records MIT license and pinned tool versions", () => {
    const snap = readSnapshot();
    expect(snap.license.spdx).toBe("MIT");
    expect(snap.versions).toMatchObject({
      shadcn: expect.any(String),
      tailwindcss: expect.any(String),
    });
  });

  it("ships the shadcn/ui MIT license text with the vendored code, unmodified", () => {
    const { license } = readSnapshot();
    const url = new URL(license.file, VENDOR_DIR);
    expect(existsSync(url), license.file).toBe(true);
    const text = readFileSync(url, "utf8");
    expect(createHash("sha256").update(text).digest("hex")).toBe(license.sha256);
    expect(text).toMatch(/^MIT License/);
    expect(text).toContain("Copyright (c)");
  });

  it("generated files are up to date with the snapshot (run `pnpm --filter @fixpoint/ds-adapter generate`)", async () => {
    const expected = await generateAll();
    for (const [name, content] of Object.entries(expected)) {
      const onDisk = await readFile(new URL(name, GENERATED_DIR), "utf8");
      expect(onDisk.replaceAll("\r\n", "\n"), name).toBe(content);
    }
  });
});

describe("adapter identity", () => {
  it("has id, license and a content-addressed version", () => {
    expect(adapter.id).toBe("shadcn-ui");
    expect(adapter.license).toBe("MIT");
    expect(adapter.version).toMatch(/^\d+\.\d+\.\d+\+new-york-v4\.theme-neutral\.[0-9a-f]{8}$/);
  });

  it("points the harness at an existing Tailwind v4 stylesheet", () => {
    expect(existsSync(adapter.harness.cssEntry)).toBe(true);
    const css = readFileSync(adapter.harness.cssEntry, "utf8");
    expect(css).toContain('@import "tailwindcss";');
    expect(css).toContain("@custom-variant dark (&:is(.dark *));");
    expect(css).toContain("--color-primary: var(--primary);");
    expect(css).toContain("--radius-sm: calc(var(--radius) * 0.6);");
  });
});

describe("tokens() — DTCG 2025.10", () => {
  it("validates against the spec structure with no errors or warnings", async () => {
    const r = validateDtcg(await adapter.tokens());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.tokenCount).toBeGreaterThan(0);
  });

  it("exports every theme color for both modes", async () => {
    const tokens = (await adapter.tokens()) as Record<
      string,
      Record<string, Record<string, unknown>>
    >;
    const theme = loadShadcnTheme();
    expect(
      Object.keys(tokens.color?.light ?? {})
        .filter((k) => !k.startsWith("$"))
        .sort(),
    ).toEqual(Object.keys(theme.colors.light).sort());
    expect(
      Object.keys(tokens.color?.dark ?? {})
        .filter((k) => !k.startsWith("$"))
        .sort(),
    ).toEqual(Object.keys(theme.colors.dark).sort());
    expect(tokens.color?.light?.primary).toEqual({
      $value: { colorSpace: "oklch", components: [0.205, 0, 0], hex: "#171717" },
    });
  });

  it("computes radius steps from --radius with shadcn's multipliers", async () => {
    const tokens = (await adapter.tokens()) as Record<string, Record<string, { $value: unknown }>>;
    const r = tokens.radius ?? {};
    expect(r.base?.$value).toEqual({ value: 0.625, unit: "rem" });
    expect(r.sm?.$value).toEqual({ value: 0.375, unit: "rem" }); // 0.625 × 0.6
    expect(r.lg?.$value).toEqual({ value: 0.625, unit: "rem" });
    expect(r["4xl"]?.$value).toEqual({ value: 1.625, unit: "rem" }); // 0.625 × 2.6
    expect(r.xs?.$value).toEqual({ value: 0.125, unit: "rem" }); // Tailwind default, not overridden
  });

  it("returns a copy (callers cannot mutate the adapter's tokens)", async () => {
    const a = await adapter.tokens();
    a.color = "mutated";
    expect((await adapter.tokens()).color).not.toBe("mutated");
  });
});

describe("components()", () => {
  it("covers every vendored ui module with unique component names", () => {
    const snap = readSnapshot();
    const uiModules = snap.items.filter((i) => i.type === "registry:ui").map((i) => i.name);
    const modules = new Set(components.map((c) => c.importPath.replace("@/components/ui/", "")));
    for (const m of uiModules) expect(modules.has(m), m).toBe(true);
    const names = components.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("extracts Button's cva variants, defaults and forwarded props", () => {
    const button = byName("Button");
    expect(button?.importPath).toBe("@/components/ui/button");
    expect(button?.props.find((p) => p.name === "variant")).toMatchObject({
      type: '"default" | "destructive" | "outline" | "secondary" | "ghost" | "link"',
      required: false,
    });
    expect(button?.props.find((p) => p.name === "asChild")).toMatchObject({
      type: "boolean",
      required: false,
    });
    expect(button?.props.find((p) => p.name === "...props")?.type).toBe(
      'React.ComponentProps<"button">',
    );
  });

  it("handles Pick<>, Omit<> and primitive aliases", () => {
    expect(byName("PaginationLink")?.props.map((p) => p.name)).toEqual([
      "isActive",
      "size",
      "...props",
    ]);
    expect(byName("NativeSelect")?.props.find((p) => p.name === "...props")?.type).toBe(
      'Omit<React.ComponentProps<"select">, "size">',
    );
    expect(byName("Combobox")?.props).toEqual([
      expect.objectContaining({
        name: "...props",
        type: "React.ComponentProps<typeof ComboboxPrimitive.Root>",
      }),
    ]);
  });

  it("does not list hooks, cva helpers or contexts", () => {
    for (const notComponent of [
      "buttonVariants",
      "useSidebar",
      "useFormField",
      "FormFieldContext",
    ]) {
      expect(byName(notComponent), notComponent).toBeUndefined();
    }
  });
});

describe("rawEquivalents()", () => {
  it("maps only to components that exist in the catalog", () => {
    const eq = adapter.rawEquivalents();
    expect(eq.button).toBe("Button");
    expect(eq.input).toBe("Input");
    for (const [raw, name] of Object.entries(eq))
      expect(byName(name), `${raw} → ${name}`).toBeDefined();
  });
});

describe("isTokenValue()", () => {
  const yes: [Parameters<DesignSystemAdapter["isTokenValue"]>[0]["kind"], string][] = [
    ["color", "primary"],
    ["color", "muted-foreground"],
    ["color", "primary/90"],
    ["color", "sidebar-accent"],
    ["color", "var(--primary)"],
    ["color", "var(--color-destructive)"],
    ["color", "[var(--ring)]"],
    ["color", "(--border)"],
    ["color", "transparent"],
    ["color", "currentColor"],
    ["space", "4"],
    ["space", "2.5"],
    ["space", "4.25"],
    ["space", "px"],
    ["space", "0"],
    ["space", "-2"],
    ["space", "1/2"],
    ["space", "full"],
    ["space", "var(--spacing)"],
    ["space", "calc(var(--spacing) * 4)"],
    ["radius", "md"],
    ["radius", "4xl"],
    ["radius", "full"],
    ["radius", ""],
    ["radius", "var(--radius)"],
    ["font", "sans"],
    ["font", "sm"],
    ["font", "semibold"],
    ["font", "tight"],
    ["font", "6"],
    ["shadow", "xs"],
    ["shadow", "none"],
    ["shadow", "var(--shadow-sm)"],
  ];
  const no: typeof yes = [
    ["color", "#ffffff"],
    ["color", "[#ff0000]"],
    ["color", "rgb(0 0 0)"],
    ["color", "oklch(0.5 0.1 20)"],
    ["color", "red-500"],
    ["color", "white"],
    ["color", "var(--brand)"],
    ["space", "13px"],
    ["space", "[13px]"],
    ["space", "1.5rem"],
    ["space", "4.3"],
    ["space", "var(--gap)"],
    ["radius", "[7px]"],
    ["radius", "8px"],
    ["font", "14px"],
    ["font", "[13px]"],
    ["font", "Arial"],
    ["shadow", "[0_0_4px_red]"],
    ["shadow", "huge"],
  ];
  it.each(yes)("%s %j is a token", (kind, raw) => {
    expect(adapter.isTokenValue({ kind, raw })).toBe(true);
  });
  it.each(no)("%s %j is hardcoded", (kind, raw) => {
    expect(adapter.isTokenValue({ kind, raw })).toBe(false);
  });
});
