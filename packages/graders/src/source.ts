/**
 * Static facts about a candidate module, from one ts-morph parse (no type checking; the compile
 * grader runs `tsc`). Used by the tokens and components graders and the compile import check.
 */
import { type Node, Project, SyntaxKind, ts } from "ts-morph";

export interface ModuleRef {
  specifier: string;
  line: number;
  kind: "import" | "export" | "dynamic-import" | "import-type" | "require" | "triple-slash";
}

export interface JsxElementInfo {
  tag: string;
  line: number;
  /** Attributes with a static string value (`type="checkbox"`, `type={"checkbox"}`); others map to null. */
  attrs: Record<string, string | null>;
}

export interface ClassString {
  text: string;
  line: number;
}

export interface StyleValue {
  property: string;
  value: string | number;
  line: number;
}

export interface SourceFacts {
  modules: ModuleRef[];
  /** Local identifier → module specifier, for every named, default and namespace import. */
  importedNames: Map<string, { specifier: string; namespace: boolean }>;
  jsx: JsxElementInfo[];
  classStrings: ClassString[];
  styleValues: StyleValue[];
  syntaxErrors: string[];
}

/** Functions whose string arguments are class lists. */
const CLASS_FUNCTIONS = new Set(["cn", "clsx", "cx", "classNames", "cva", "twMerge", "twJoin"]);

let project: Project | undefined;
function getProject(): Project {
  project ??= new Project({
    useInMemoryFileSystem: true,
    skipLoadingLibFiles: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, allowJs: false, noLib: true },
  });
  return project;
}

const lineOf = (n: Node) => n.getStartLineNumber();

/** String fragments inside `node`: string literals and template literal text, each once. */
function collectStrings(node: Node, seen: Set<number>, out: ClassString[]): void {
  const visit = (n: Node) => {
    const k = n.getKind();
    if (
      k === SyntaxKind.StringLiteral ||
      k === SyntaxKind.NoSubstitutionTemplateLiteral ||
      k === SyntaxKind.TemplateHead ||
      k === SyntaxKind.TemplateMiddle ||
      k === SyntaxKind.TemplateTail
    ) {
      if (seen.has(n.getStart())) return;
      seen.add(n.getStart());
      const lit = n.compilerNode as ts.LiteralLikeNode;
      out.push({ text: lit.text, line: lineOf(n) });
      return;
    }
    n.forEachChild(visit);
  };
  visit(node);
}

function staticString(init: Node | undefined): string | null {
  if (!init) return "";
  if (init.isKind(SyntaxKind.StringLiteral)) return init.getLiteralText();
  if (init.isKind(SyntaxKind.JsxExpression)) {
    const e = init.getExpression();
    if (e?.isKind(SyntaxKind.StringLiteral) || e?.isKind(SyntaxKind.NoSubstitutionTemplateLiteral))
      return e.getLiteralText();
  }
  return null;
}

export function analyzeSource(tsx: string): SourceFacts {
  const sf = getProject().createSourceFile("candidate.tsx", tsx, { overwrite: true });
  try {
    const facts: SourceFacts = {
      modules: [],
      importedNames: new Map(),
      jsx: [],
      classStrings: [],
      styleValues: [],
      syntaxErrors: [],
    };
    // Parse diagnostics only (no binder/checker).
    const parseDiagnostics =
      (sf.compilerNode as unknown as { parseDiagnostics?: ts.DiagnosticWithLocation[] })
        .parseDiagnostics ?? [];
    for (const d of parseDiagnostics) {
      facts.syntaxErrors.push(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    }

    const node = sf.compilerNode;
    for (const ref of [
      ...node.referencedFiles,
      ...node.typeReferenceDirectives,
      ...node.libReferenceDirectives,
    ]) {
      facts.modules.push({
        specifier: ref.fileName,
        line: sf.getLineAndColumnAtPos(ref.pos).line,
        kind: "triple-slash",
      });
    }

    for (const imp of sf.getImportDeclarations()) {
      const specifier = imp.getModuleSpecifierValue();
      facts.modules.push({ specifier, line: lineOf(imp), kind: "import" });
      const def = imp.getDefaultImport();
      if (def) facts.importedNames.set(def.getText(), { specifier, namespace: false });
      const ns = imp.getNamespaceImport();
      if (ns) facts.importedNames.set(ns.getText(), { specifier, namespace: true });
      for (const named of imp.getNamedImports()) {
        const local = named.getAliasNode()?.getText() ?? named.getName();
        facts.importedNames.set(local, { specifier, namespace: false });
      }
    }
    for (const exp of sf.getExportDeclarations()) {
      const specifier = exp.getModuleSpecifierValue();
      if (specifier) facts.modules.push({ specifier, line: lineOf(exp), kind: "export" });
    }

    const seenStrings = new Set<number>();
    sf.forEachDescendant((node) => {
      if (node.isKind(SyntaxKind.CallExpression)) {
        const callee = node.getExpression();
        const arg = node.getArguments()[0];
        const argText =
          arg?.isKind(SyntaxKind.StringLiteral) ||
          arg?.isKind(SyntaxKind.NoSubstitutionTemplateLiteral)
            ? arg.getLiteralText()
            : undefined;
        if (callee.getKind() === SyntaxKind.ImportKeyword) {
          facts.modules.push({
            specifier: argText ?? "<non-literal>",
            line: lineOf(node),
            kind: "dynamic-import",
          });
        } else if (callee.getText() === "require") {
          facts.modules.push({
            specifier: argText ?? "<non-literal>",
            line: lineOf(node),
            kind: "require",
          });
        } else if (CLASS_FUNCTIONS.has(callee.getText())) {
          for (const a of node.getArguments()) collectStrings(a, seenStrings, facts.classStrings);
        }
        return;
      }
      if (node.isKind(SyntaxKind.ImportType)) {
        const arg = node.getArgument();
        const lit = arg.isKind(SyntaxKind.LiteralType) ? arg.getLiteral() : undefined;
        facts.modules.push({
          specifier: lit?.isKind(SyntaxKind.StringLiteral) ? lit.getLiteralText() : "<non-literal>",
          line: lineOf(node),
          kind: "import-type",
        });
        return;
      }
      if (
        node.isKind(SyntaxKind.JsxOpeningElement) ||
        node.isKind(SyntaxKind.JsxSelfClosingElement)
      ) {
        const attrs: Record<string, string | null> = {};
        for (const a of node.getAttributes()) {
          if (!a.isKind(SyntaxKind.JsxAttribute)) continue;
          const name = a.getNameNode().getText();
          const init = a.getInitializer();
          attrs[name] = staticString(init);
          if ((name === "className" || name === "class") && init) {
            collectStrings(init, seenStrings, facts.classStrings);
          }
          if (name === "style" && init?.isKind(SyntaxKind.JsxExpression)) {
            const obj = init.getExpression();
            if (obj?.isKind(SyntaxKind.ObjectLiteralExpression)) {
              for (const p of obj.getProperties()) {
                if (!p.isKind(SyntaxKind.PropertyAssignment)) continue;
                const nameNode = p.getNameNode();
                const property = nameNode.isKind(SyntaxKind.StringLiteral)
                  ? nameNode.getLiteralText()
                  : nameNode.getText();
                const v = p.getInitializer();
                let value: string | number | undefined;
                if (
                  v?.isKind(SyntaxKind.StringLiteral) ||
                  v?.isKind(SyntaxKind.NoSubstitutionTemplateLiteral)
                ) {
                  value = v.getLiteralText();
                } else if (v?.isKind(SyntaxKind.NumericLiteral)) {
                  value = v.getLiteralValue();
                } else if (
                  v?.isKind(SyntaxKind.PrefixUnaryExpression) &&
                  v.getOperatorToken() === SyntaxKind.MinusToken &&
                  v.getOperand().isKind(SyntaxKind.NumericLiteral)
                ) {
                  value = -Number(v.getOperand().getText());
                }
                if (value !== undefined)
                  facts.styleValues.push({ property, value, line: lineOf(p) });
              }
            }
          }
        }
        facts.jsx.push({ tag: node.getTagNameNode().getText(), line: lineOf(node), attrs });
      }
    });
    return facts;
  } finally {
    sf.forget();
    getProject().removeSourceFile(sf);
  }
}
