/**
 * Raw HTML elements that have a direct shadcn/ui equivalent. Only 1:1 replacements are listed;
 * structural elements (div, nav, a, ul) are not, since shadcn has no single drop-in for them.
 * Every value must be a component in the catalog (enforced by tests).
 */
export const SHADCN_RAW_EQUIVALENTS: Readonly<Record<string, string>> = Object.freeze({
  button: "Button",
  input: "Input",
  "input[type=checkbox]": "Checkbox",
  "input[type=radio]": "RadioGroupItem",
  "input[type=range]": "Slider",
  textarea: "Textarea",
  select: "NativeSelect",
  label: "Label",
  table: "Table",
  thead: "TableHeader",
  tbody: "TableBody",
  tfoot: "TableFooter",
  tr: "TableRow",
  th: "TableHead",
  td: "TableCell",
  caption: "TableCaption",
  hr: "Separator",
  progress: "Progress",
  kbd: "Kbd",
  dialog: "Dialog",
});
