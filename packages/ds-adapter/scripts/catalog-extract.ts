/**
 * Syntactic extraction of a component catalog from vendored shadcn/ui sources.
 *
 * Why syntactic (no type checker): shadcn components spread `...props` onto DOM elements or
 * primitives, so a checker would expand `React.ComponentProps<"button">` into hundreds of DOM
 * props. The catalog instead lists each component's *own* props (declared type-literal members,
 * cva variants, Pick<> keys) plus one `...props` entry naming the forwarded type.
 */
import { basename } from "node:path";
import {
  type ArrowFunction,
  type FunctionDeclaration,
  type FunctionExpression,
  type InterfaceDeclaration,
  Node,
  type ObjectLiteralExpression,
  Project,
  type SourceFile,
  type TypeNode,
} from "ts-morph";
import type { ComponentSpec } from "../src/types.js";

export const IMPORT_PREFIX = "@/components/ui/";
export const PASSTHROUGH = "...props";

type Prop = ComponentSpec["props"][number];

interface Resolved {
  props: Prop[];
  passthrough: string[];
}

const empty = (): Resolved => ({ props: [], passthrough: [] });

function merge(into: Resolved, from: Resolved): Resolved {
  for (const p of from.props) {
    const i = into.props.findIndex((q) => q.name === p.name);
    if (i >= 0) into.props[i] = p;
    else into.props.push(p);
  }
  into.passthrough.push(...from.passthrough);
  return into;
}

function stringLiteralKeys(node: TypeNode | undefined): string[] {
  if (!node) return [];
  if (Node.isUnionTypeNode(node)) return node.getTypeNodes().flatMap(stringLiteralKeys);
  if (Node.isLiteralTypeNode(node)) {
    const lit = node.getLiteral();
    if (Node.isStringLiteral(lit)) return [lit.getLiteralValue()];
  }
  return [];
}

function jsDocOf(node: Node): string | undefined {
  if (!Node.isJSDocable(node)) return undefined;
  const text = node
    .getJsDocs()
    .map((d) => d.getDescription().trim())
    .filter(Boolean)
    .join("\n");
  return text || undefined;
}

/** `cva(base, { variants: {...}, defaultVariants: {...} })` bound to `name` in this file. */
function cvaVariantProps(file: SourceFile, name: string): Prop[] | undefined {
  const decl = file.getVariableDeclaration(name);
  const init = decl?.getInitializer();
  if (!init || !Node.isCallExpression(init)) return undefined;
  if (init.getExpression().getText() !== "cva") return undefined;
  const config = init.getArguments()[1];
  if (!config || !Node.isObjectLiteralExpression(config)) return [];
  const objProp = (o: ObjectLiteralExpression, key: string) => {
    const p = o.getProperty(key);
    if (!p || !Node.isPropertyAssignment(p)) return undefined;
    const v = p.getInitializer();
    return v && Node.isObjectLiteralExpression(v) ? v : undefined;
  };
  const keyOf = (p: Node) =>
    Node.isPropertyAssignment(p)
      ? p
          .getNameNode()
          .getText()
          .replace(/^["']|["']$/g, "")
      : "";
  const variants = objProp(config, "variants");
  const defaults = objProp(config, "defaultVariants");
  if (!variants) return [];
  return variants.getProperties().map((vp) => {
    const variantName = keyOf(vp);
    const opts =
      Node.isPropertyAssignment(vp) && Node.isObjectLiteralExpression(vp.getInitializer())
        ? (vp.getInitializer() as ObjectLiteralExpression).getProperties().map(keyOf)
        : [];
    const isBool = opts.length > 0 && opts.every((o) => o === "true" || o === "false");
    const type = isBool ? "boolean" : opts.map((o) => JSON.stringify(o)).join(" | ");
    const def = defaults?.getProperty(variantName);
    const defText =
      def && Node.isPropertyAssignment(def) ? def.getInitializer()?.getText() : undefined;
    const prop: Prop = { name: variantName, type, required: false };
    if (defText) prop.description = `cva variant; default ${defText}`;
    else prop.description = "cva variant";
    return prop;
  });
}

function resolveInterface(file: SourceFile, decl: InterfaceDeclaration): Resolved {
  const out = empty();
  for (const h of decl.getHeritageClauses()) {
    for (const t of h.getTypeNodes()) merge(out, resolveType(file, t));
  }
  for (const m of decl.getProperties()) {
    const prop: Prop = {
      name: m.getName(),
      type: m.getTypeNode()?.getText() ?? "unknown",
      required: !m.hasQuestionToken(),
    };
    const doc = jsDocOf(m);
    if (doc) prop.description = doc;
    out.props.push(prop);
  }
  return out;
}

function resolveType(file: SourceFile, node: TypeNode, depth = 0): Resolved {
  if (depth > 8) return { props: [], passthrough: [node.getText()] };
  if (Node.isParenthesizedTypeNode(node)) return resolveType(file, node.getTypeNode(), depth + 1);
  if (Node.isIntersectionTypeNode(node)) {
    return node
      .getTypeNodes()
      .reduce((acc, t) => merge(acc, resolveType(file, t, depth + 1)), empty());
  }
  if (Node.isTypeLiteral(node)) {
    const out = empty();
    for (const m of node.getMembers()) {
      if (!Node.isPropertySignature(m)) continue;
      const prop: Prop = {
        name: m.getName().replace(/^["']|["']$/g, ""),
        type: m.getTypeNode()?.getText() ?? "unknown",
        required: !m.hasQuestionToken(),
      };
      const doc = jsDocOf(m);
      if (doc) prop.description = doc;
      out.props.push(prop);
    }
    return out;
  }
  if (Node.isTypeReference(node)) {
    const name = node.getTypeName().getText();
    const args = node.getTypeArguments();
    if (name === "VariantProps" && args[0] && Node.isTypeQuery(args[0])) {
      const target = args[0].getExprName().getText();
      const variants = cvaVariantProps(file, target);
      if (variants) return { props: variants, passthrough: [] };
    }
    if (name === "Pick" && args[0] && args[1]) {
      const base = args[0].getText();
      return {
        props: stringLiteralKeys(args[1]).map((k) => ({
          name: k,
          type: `${base}[${JSON.stringify(k)}]`,
          required: false,
        })),
        passthrough: [],
      };
    }
    if (name === "Omit" && args[0] && args[1]) {
      const omitted = new Set(stringLiteralKeys(args[1]));
      const inner = resolveType(file, args[0], depth + 1);
      return {
        props: inner.props.filter((p) => !omitted.has(p.name)),
        passthrough: inner.passthrough.map(
          (t) => `Omit<${t}, ${[...omitted].map((k) => JSON.stringify(k)).join(" | ")}>`,
        ),
      };
    }
    if (args.length === 0) {
      const alias = file.getTypeAlias(name);
      const aliasNode = alias?.getTypeNode();
      if (aliasNode && alias?.getTypeParameters().length === 0) {
        return resolveType(file, aliasNode, depth + 1);
      }
      const iface = file.getInterface(name);
      if (iface && iface.getTypeParameters().length === 0) return resolveInterface(file, iface);
    }
  }
  return { props: [], passthrough: [node.getText()] };
}

type Fn = FunctionDeclaration | ArrowFunction | FunctionExpression;

function propsOfFunction(file: SourceFile, fn: Fn): Prop[] {
  const param = fn.getParameters()[0];
  if (!param) return [];
  const typeNode = param.getTypeNode();
  const resolved = typeNode ? resolveType(file, typeNode) : empty();

  // Destructured defaults (`variant = "default"`) make a prop optional.
  const nameNode = param.getNameNode();
  if (Node.isObjectBindingPattern(nameNode)) {
    for (const el of nameNode.getElements()) {
      if (el.getDotDotDotToken()) continue;
      const key = (el.getPropertyNameNode() ?? el.getNameNode()).getText();
      const init = el.getInitializer();
      const p = resolved.props.find((q) => q.name === key);
      if (p && init) {
        p.required = false;
        const d = `default ${init.getText()}`;
        if (!p.description) p.description = d;
        else if (!p.description.includes("default")) p.description = `${p.description}; ${d}`;
      }
    }
  }

  const props = [...resolved.props];
  if (resolved.passthrough.length > 0) {
    props.push({
      name: PASSTHROUGH,
      type: resolved.passthrough.join(" & "),
      required: false,
      description: "Remaining props are forwarded to the underlying element or primitive.",
    });
  }
  return props;
}

function exportedNames(file: SourceFile): string[] {
  const names: string[] = [];
  for (const ed of file.getExportDeclarations()) {
    if (ed.isTypeOnly()) continue;
    for (const s of ed.getNamedExports()) {
      if (s.isTypeOnly()) continue;
      names.push((s.getAliasNode() ?? s.getNameNode()).getText());
    }
  }
  for (const fn of file.getFunctions()) {
    if (fn.isExported() && fn.getName()) names.push(fn.getName() as string);
  }
  for (const vs of file.getVariableStatements()) {
    if (!vs.isExported()) continue;
    for (const d of vs.getDeclarations()) names.push(d.getName());
  }
  return [...new Set(names)];
}

/** Local name behind an export (handles `export { A as B }`). */
function localNameOf(file: SourceFile, exported: string): string {
  for (const ed of file.getExportDeclarations()) {
    for (const s of ed.getNamedExports()) {
      if ((s.getAliasNode() ?? s.getNameNode()).getText() === exported) {
        return s.getNameNode().getText();
      }
    }
  }
  return exported;
}

function componentFromExport(
  file: SourceFile,
  exported: string,
  importPath: string,
): ComponentSpec | undefined {
  if (!/^[A-Z]/.test(exported)) return undefined; // hooks, cva helpers, constants
  const local = localNameOf(file, exported);

  const fn = file.getFunction(local);
  if (fn) return { name: exported, importPath, props: propsOfFunction(file, fn) };

  const v = file.getVariableDeclaration(local);
  const init = v?.getInitializer();
  if (!init) return undefined;
  if (Node.isArrowFunction(init) || Node.isFunctionExpression(init)) {
    return { name: exported, importPath, props: propsOfFunction(file, init) };
  }
  if (Node.isPropertyAccessExpression(init) || Node.isIdentifier(init)) {
    // Re-exported primitive, e.g. `const Combobox = ComboboxPrimitive.Root`.
    return {
      name: exported,
      importPath,
      props: [
        {
          name: PASSTHROUGH,
          type: `React.ComponentProps<typeof ${init.getText()}>`,
          required: false,
          description: `Alias of ${init.getText()}; all props are forwarded.`,
        },
      ],
    };
  }
  return undefined; // contexts, constants
}

export interface CatalogEntryFile {
  file: string;
  components: ComponentSpec[];
}

/** Extract components from the given vendored `ui/*.tsx` files (sorted, deterministic). */
export function extractCatalog(uiFiles: string[]): CatalogEntryFile[] {
  const project = new Project({
    useInMemoryFileSystem: false,
    skipAddingFilesFromTsConfig: true,
    skipFileDependencyResolution: true,
    compilerOptions: { jsx: 4 /* ReactJSX */, allowJs: false },
  });
  const out: CatalogEntryFile[] = [];
  for (const path of [...uiFiles].sort()) {
    const file = project.addSourceFileAtPath(path);
    const stem = basename(path).replace(/\.tsx?$/, "");
    const importPath = `${IMPORT_PREFIX}${stem}`;
    const components = exportedNames(file)
      .map((n) => componentFromExport(file, n, importPath))
      .filter((c): c is ComponentSpec => c !== undefined);
    out.push({ file: `ui/${basename(path)}`, components });
  }
  return out;
}
