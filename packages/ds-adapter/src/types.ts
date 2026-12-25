import type { DTCGTokenFile } from "./dtcg/types.js";

export type TokenValueKind = "color" | "space" | "radius" | "font" | "shadow";

/**
 * A design system as FixpointBench sees it. Contract: docs/design/A1.md §4.
 * Changing this interface is a contract change (ADR or ROADMAP decision entry).
 */
export interface DesignSystemAdapter {
  id: string;
  version: string;
  license: string;
  /** Design tokens as a DTCG 2025.10 token file. */
  tokens(): Promise<DTCGTokenFile>;
  components(): Promise<ComponentSpec[]>;
  /**
   * Raw HTML element → DS component that should be used instead, e.g. `{ button: "Button" }`.
   * Keys are a tag name, or `tag[attr=value]` for attribute-specific equivalents
   * (e.g. `input[type=checkbox]`); the most specific matching key wins.
   */
  rawEquivalents(): Record<string, string>;
  /**
   * Whether a styling value refers to the design system's tokens rather than a hardcoded value.
   * `raw` is either a utility-class value (the part after the utility prefix, e.g. `primary`
   * from `bg-primary`, `4` from `p-4`, `[13px]` from `p-[13px]`) or a CSS value from a `style`
   * prop (e.g. `var(--primary)`, `#fff`, `12px`).
   */
  isTokenValue(v: { kind: TokenValueKind; raw: string }): boolean;
  harness: { cssEntry: string; providerImport?: string; providerName?: string };
}

export interface ComponentSpec {
  name: string;
  importPath: string;
  props: { name: string; type: string; required: boolean; description?: string }[];
  docs?: string;
  examples?: string[];
}
