/**
 * Structural validator for the Design Tokens Format Module 2025.10 (+ Color Module 2025.10).
 *
 * There is no official JSON Schema for 2025.10 (the spec notes one is being explored), so this
 * encodes the spec's rules directly:
 *  - token = object with `$value`; group = object without. A token must not have children.
 *  - names: not starting with `$`, no `{`, `}`, `.`; `$root` is the only reserved child name.
 *  - allowed `$` properties for tokens and groups; `$description` string, `$extensions` object,
 *    `$deprecated` boolean | string.
 *  - type resolution: own `$type` → nearest ancestor group `$type` → type of the referenced token
 *    (for whole-value aliases); otherwise invalid. Types are never guessed from values.
 *  - `$value` shape for all 13 types; color spaces and component ranges from the Color Module.
 *  - curly-brace references must target an existing token (not a group), must not be circular,
 *    and must have the expected type where the position is typed. JSON Pointer `$ref` objects
 *    must resolve within the document.
 * Not supported: `$extends` (reported as an error so it is never silently accepted).
 */
import { DTCG_COLOR_SPACES, DTCG_TYPES, type DTCGType } from "./types.js";

export interface DTCGIssue {
  path: string;
  message: string;
}

export interface DTCGValidationResult {
  valid: boolean;
  errors: DTCGIssue[];
  warnings: DTCGIssue[];
  tokenCount: number;
  groupCount: number;
  tokensByType: Partial<Record<DTCGType, number>>;
}

type Json = unknown;
type Obj = Record<string, Json>;

const TOKEN_PROPS = new Set(["$value", "$type", "$description", "$extensions", "$deprecated"]);
const GROUP_PROPS = new Set(["$type", "$description", "$extensions", "$deprecated", "$extends"]);
const FONT_WEIGHT_ALIASES = new Set([
  "thin",
  "hairline",
  "extra-light",
  "ultra-light",
  "light",
  "normal",
  "regular",
  "book",
  "medium",
  "semi-bold",
  "demi-bold",
  "bold",
  "extra-bold",
  "ultra-bold",
  "black",
  "heavy",
  "extra-black",
  "ultra-black",
]);
const STROKE_KEYWORDS = new Set([
  "solid",
  "dashed",
  "dotted",
  "double",
  "groove",
  "ridge",
  "outset",
  "inset",
]);
const REF_RE = /^\{([^{}]+)\}$/;

const isObj = (v: Json): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: Json): v is number => typeof v === "number" && Number.isFinite(v);
const isDtcgType = (v: Json): v is DTCGType =>
  typeof v === "string" && (DTCG_TYPES as readonly string[]).includes(v);

/** Inclusive/exclusive ranges per color space component, from the Color Module. */
type Range = [min: number, max: number, maxExclusive?: boolean];
const ANY: Range = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
const UNIT: Range = [0, 1];
const HUE: Range = [0, 360, true];
const PCT: Range = [0, 100];
const COLOR_RANGES: Record<string, [Range, Range, Range]> = {
  srgb: [UNIT, UNIT, UNIT],
  "srgb-linear": [UNIT, UNIT, UNIT],
  "display-p3": [UNIT, UNIT, UNIT],
  "a98-rgb": [UNIT, UNIT, UNIT],
  "prophoto-rgb": [UNIT, UNIT, UNIT],
  rec2020: [UNIT, UNIT, UNIT],
  hsl: [HUE, PCT, PCT],
  hwb: [HUE, PCT, PCT],
  lab: [PCT, ANY, ANY],
  lch: [PCT, [0, Number.POSITIVE_INFINITY], HUE],
  oklab: [UNIT, ANY, ANY],
  oklch: [UNIT, [0, Number.POSITIVE_INFINITY], HUE],
  "xyz-d65": [UNIT, UNIT, UNIT],
  "xyz-d50": [UNIT, UNIT, UNIT],
};

interface TokenEntry {
  path: string[];
  node: Obj;
  inheritedType?: DTCGType;
}

export function validateDtcg(file: Json): DTCGValidationResult {
  const errors: DTCGIssue[] = [];
  const warnings: DTCGIssue[] = [];
  const tokens = new Map<string, TokenEntry>();
  const groups = new Set<string>();
  const err = (path: string[] | string, message: string) =>
    errors.push({ path: typeof path === "string" ? path : path.join(".") || "(root)", message });
  const warn = (path: string[] | string, message: string) =>
    warnings.push({ path: typeof path === "string" ? path : path.join(".") || "(root)", message });

  if (!isObj(file)) {
    err([], "token file must be a JSON object (the root group)");
    return { valid: false, errors, warnings, tokenCount: 0, groupCount: 0, tokensByType: {} };
  }

  const checkCommon = (path: string[], node: Obj) => {
    if ("$description" in node && typeof node.$description !== "string")
      err(path, "$description must be a string");
    if ("$extensions" in node && !isObj(node.$extensions))
      err(path, "$extensions must be an object");
    if (
      "$deprecated" in node &&
      typeof node.$deprecated !== "boolean" &&
      typeof node.$deprecated !== "string"
    )
      err(path, "$deprecated must be a boolean or string");
    if ("$type" in node && !isDtcgType(node.$type))
      err(path, `unknown $type ${JSON.stringify(node.$type)}`);
  };

  const lowerNames = new Map<string, string>();

  const walk = (path: string[], node: Obj, inheritedType: DTCGType | undefined) => {
    if ("$value" in node) {
      for (const k of Object.keys(node)) {
        if (k.startsWith("$")) {
          if (!TOKEN_PROPS.has(k)) err(path, `unknown token property ${k}`);
        } else err(path, `token must not contain child "${k}" (an object with $value is a token)`);
      }
      checkCommon(path, node);
      const entry: TokenEntry = { path, node };
      if (inheritedType) entry.inheritedType = inheritedType;
      tokens.set(path.join("."), entry);
      return;
    }
    groups.add(path.join("."));
    checkCommon(path, node);
    if ("$extends" in node)
      err(path, "$extends is not supported by this validator (inheritance not resolved)");
    const groupType = isDtcgType(node.$type) ? node.$type : inheritedType;
    for (const [k, child] of Object.entries(node)) {
      if (k.startsWith("$") && k !== "$root") {
        if (!GROUP_PROPS.has(k)) err(path, `unknown group property ${k}`);
        continue;
      }
      const childPath = [...path, k];
      if (k !== "$root" && /[{}.]/.test(k)) err(childPath, "name must not contain '{', '}' or '.'");
      if (k === "") err(childPath, "name must not be empty");
      const full = childPath.join(".").toLowerCase();
      const prev = lowerNames.get(full);
      if (prev && prev !== childPath.join("."))
        warn(childPath, `name differs only by case from ${prev}`);
      lowerNames.set(full, childPath.join("."));
      if (!isObj(child)) {
        err(childPath, "expected a token or group object");
        continue;
      }
      if (k === "$root" && !("$value" in child)) err(childPath, "$root must be a token");
      walk(childPath, child, groupType);
    }
  };
  walk([], file, undefined);

  // ---- type resolution (with alias following + cycle detection) ----
  const resolvedTypes = new Map<string, DTCGType | null>();
  const refTarget = (v: Json): string | undefined => {
    if (typeof v !== "string") return undefined;
    return REF_RE.exec(v)?.[1];
  };

  const resolveType = (key: string, stack: string[] = []): DTCGType | null => {
    if (resolvedTypes.has(key)) return resolvedTypes.get(key) ?? null;
    const entry = tokens.get(key);
    if (!entry) return null;
    if (stack.includes(key)) return null; // cycles are reported by findCycles()
    let t: DTCGType | null = null;
    if (isDtcgType(entry.node.$type)) t = entry.node.$type;
    else if (entry.inheritedType) t = entry.inheritedType;
    else {
      const target = refTarget(entry.node.$value);
      if (target !== undefined && tokens.has(target)) t = resolveType(target, [...stack, key]);
    }
    resolvedTypes.set(key, t);
    return t;
  };

  // ---- value validation ----
  const resolvePointer = (pointer: string): boolean => {
    if (!pointer.startsWith("#")) return false;
    const parts = pointer
      .slice(1)
      .split("/")
      .slice(1)
      .map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"));
    let cur: Json = file;
    for (const p of parts) {
      if (Array.isArray(cur)) cur = cur[Number(p)];
      else if (isObj(cur)) cur = cur[p];
      else return false;
      if (cur === undefined) return false;
    }
    return true;
  };

  /** Returns true if `v` is a reference (curly or $ref) and validates it. */
  const checkRef = (path: string, v: Json, expected: DTCGType | undefined): boolean => {
    const target = refTarget(v);
    if (target !== undefined) {
      if (groups.has(target)) err(path, `reference {${target}} targets a group, not a token`);
      else if (!tokens.has(target)) err(path, `unresolved reference {${target}}`);
      else if (expected) {
        const t = resolveType(target);
        if (t && t !== expected)
          err(path, `reference {${target}} has type ${t}, expected ${expected}`);
      }
      return true;
    }
    if (isObj(v) && "$ref" in v) {
      if (typeof v.$ref !== "string" || !resolvePointer(v.$ref))
        err(path, `unresolved JSON Pointer ${JSON.stringify(v.$ref)}`);
      return true;
    }
    return false;
  };

  const checkNumberIn = (path: string, v: Json, r: Range, label: string) => {
    if (checkRef(path, v, undefined)) return;
    if (v === "none") return;
    if (!isNum(v)) return err(path, `${label} must be a number or "none"`);
    const [min, max, maxExcl] = r;
    if (v < min || (maxExcl ? v >= max : v > max))
      err(path, `${label} ${v} out of range [${min}, ${max}${maxExcl ? ")" : "]"}`);
  };

  const checkColor = (path: string, v: Json) => {
    if (checkRef(path, v, "color")) return;
    if (!isObj(v)) return err(path, "color $value must be an object");
    const cs = v.colorSpace;
    if (typeof cs !== "string" || !(DTCG_COLOR_SPACES as readonly string[]).includes(cs))
      return err(path, `unknown colorSpace ${JSON.stringify(cs)}`);
    const ranges = COLOR_RANGES[cs] as [Range, Range, Range];
    if (!Array.isArray(v.components) || v.components.length !== 3)
      return err(path, "components must be an array of 3 entries");
    v.components.forEach((c, i) => {
      checkNumberIn(`${path}.components[${i}]`, c, ranges[i] as Range, `${cs} component ${i}`);
    });
    if ("alpha" in v) checkNumberIn(`${path}.alpha`, v.alpha, UNIT, "alpha");
    if ("hex" in v && (typeof v.hex !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v.hex)))
      err(path, "hex must be 6-digit CSS hex notation, e.g. #ff00ff");
    for (const k of Object.keys(v))
      if (!["colorSpace", "components", "alpha", "hex"].includes(k))
        warn(path, `unknown color property ${k}`);
  };

  const checkUnitValue = (path: string, v: Json, type: DTCGType, units: string[]) => {
    if (checkRef(path, v, type)) return;
    if (!isObj(v)) return err(path, `${type} must be an object { value, unit }`);
    if (!checkRef(`${path}.value`, v.value, undefined) && !isNum(v.value))
      err(path, `${type}.value must be a number`);
    if (!checkRef(`${path}.unit`, v.unit, undefined) && !units.includes(v.unit as string))
      err(path, `${type}.unit must be one of ${units.join(", ")} (got ${JSON.stringify(v.unit)})`);
  };
  const checkDimension = (p: string, v: Json) => checkUnitValue(p, v, "dimension", ["px", "rem"]);
  const checkDuration = (p: string, v: Json) => checkUnitValue(p, v, "duration", ["ms", "s"]);

  const checkFontFamily = (path: string, v: Json) => {
    if (checkRef(path, v, "fontFamily")) return;
    if (typeof v === "string" && v.length > 0) return;
    if (Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === "string" && s.length > 0))
      return;
    err(path, "fontFamily must be a non-empty string or array of strings");
  };
  const checkFontWeight = (path: string, v: Json) => {
    if (checkRef(path, v, "fontWeight")) return;
    if (isNum(v) && v >= 1 && v <= 1000) return;
    if (typeof v === "string" && FONT_WEIGHT_ALIASES.has(v)) return;
    err(
      path,
      `fontWeight must be a number in [1, 1000] or a spec alias (got ${JSON.stringify(v)})`,
    );
  };
  const checkNumber = (path: string, v: Json) => {
    if (checkRef(path, v, "number")) return;
    if (!isNum(v)) err(path, "number must be a JSON number");
  };
  const checkCubicBezier = (path: string, v: Json) => {
    if (checkRef(path, v, "cubicBezier")) return;
    if (!Array.isArray(v) || v.length !== 4 || !v.every(isNum))
      return err(path, "cubicBezier must be an array of 4 numbers");
    const [x1, , x2] = v as number[];
    if ((x1 as number) < 0 || (x1 as number) > 1 || (x2 as number) < 0 || (x2 as number) > 1)
      err(path, "cubicBezier x coordinates must be in [0, 1]");
  };
  const checkStrokeStyle = (path: string, v: Json) => {
    if (checkRef(path, v, "strokeStyle")) return;
    if (typeof v === "string") {
      if (!STROKE_KEYWORDS.has(v)) err(path, `unknown strokeStyle keyword ${v}`);
      return;
    }
    if (!isObj(v)) return err(path, "strokeStyle must be a keyword or { dashArray, lineCap }");
    if (!Array.isArray(v.dashArray) || v.dashArray.length === 0)
      err(path, "strokeStyle.dashArray must be a non-empty array");
    else for (const [i, d] of v.dashArray.entries()) checkDimension(`${path}.dashArray[${i}]`, d);
    if (!["round", "butt", "square"].includes(v.lineCap as string))
      err(path, "strokeStyle.lineCap must be round, butt or square");
  };
  const requireKeys = (path: string, v: Obj, keys: string[]) => {
    for (const k of keys) if (!(k in v)) err(path, `missing required property ${k}`);
  };
  const checkShadowObj = (path: string, v: Json) => {
    if (checkRef(path, v, "shadow")) return;
    if (!isObj(v)) return err(path, "shadow layer must be an object");
    requireKeys(path, v, ["color", "offsetX", "offsetY", "blur", "spread"]);
    if ("color" in v) checkColor(`${path}.color`, v.color);
    for (const k of ["offsetX", "offsetY", "blur", "spread"])
      if (k in v) checkDimension(`${path}.${k}`, v[k]);
    if ("inset" in v && typeof v.inset !== "boolean") err(path, "shadow.inset must be a boolean");
  };

  const checkValue = (path: string, type: DTCGType, v: Json) => {
    if (checkRef(path, v, type)) return;
    switch (type) {
      case "color":
        return checkColor(path, v);
      case "dimension":
        return checkDimension(path, v);
      case "duration":
        return checkDuration(path, v);
      case "fontFamily":
        return checkFontFamily(path, v);
      case "fontWeight":
        return checkFontWeight(path, v);
      case "number":
        return checkNumber(path, v);
      case "cubicBezier":
        return checkCubicBezier(path, v);
      case "strokeStyle":
        return checkStrokeStyle(path, v);
      case "border": {
        if (!isObj(v)) return err(path, "border must be an object");
        requireKeys(path, v, ["color", "width", "style"]);
        if ("color" in v) checkColor(`${path}.color`, v.color);
        if ("width" in v) checkDimension(`${path}.width`, v.width);
        if ("style" in v) checkStrokeStyle(`${path}.style`, v.style);
        return;
      }
      case "transition": {
        if (!isObj(v)) return err(path, "transition must be an object");
        requireKeys(path, v, ["duration", "delay", "timingFunction"]);
        if ("duration" in v) checkDuration(`${path}.duration`, v.duration);
        if ("delay" in v) checkDuration(`${path}.delay`, v.delay);
        if ("timingFunction" in v) checkCubicBezier(`${path}.timingFunction`, v.timingFunction);
        return;
      }
      case "shadow": {
        if (Array.isArray(v)) {
          if (v.length === 0) return err(path, "shadow array must not be empty");
          v.forEach((layer, i) => {
            checkShadowObj(`${path}[${i}]`, layer);
          });
          return;
        }
        return checkShadowObj(path, v);
      }
      case "gradient": {
        if (!Array.isArray(v) || v.length === 0)
          return err(path, "gradient must be a non-empty array of stops");
        for (const [i, stop] of v.entries()) {
          const p = `${path}[${i}]`;
          // The spec allows references among stops without naming their target type.
          if (checkRef(p, stop, undefined)) continue;
          if (!isObj(stop)) {
            err(p, "gradient stop must be an object");
            continue;
          }
          requireKeys(p, stop, ["color", "position"]);
          if ("color" in stop) checkColor(`${p}.color`, stop.color);
          if ("position" in stop) checkNumber(`${p}.position`, stop.position);
        }
        return;
      }
      case "typography": {
        if (!isObj(v)) return err(path, "typography must be an object");
        requireKeys(path, v, [
          "fontFamily",
          "fontSize",
          "fontWeight",
          "letterSpacing",
          "lineHeight",
        ]);
        if ("fontFamily" in v) checkFontFamily(`${path}.fontFamily`, v.fontFamily);
        if ("fontSize" in v) checkDimension(`${path}.fontSize`, v.fontSize);
        if ("fontWeight" in v) checkFontWeight(`${path}.fontWeight`, v.fontWeight);
        if ("letterSpacing" in v) checkDimension(`${path}.letterSpacing`, v.letterSpacing);
        if ("lineHeight" in v) checkNumber(`${path}.lineHeight`, v.lineHeight);
        return;
      }
    }
  };

  // ---- alias cycles (whole-value references), independent of explicit $type ----
  const cyclic = new Set<string>();
  for (const start of tokens.keys()) {
    const chain: string[] = [];
    let cur: string | undefined = start;
    while (cur !== undefined && tokens.has(cur)) {
      if (chain.includes(cur)) {
        if (cur === start) {
          err(start, `circular reference: ${[...chain, cur].join(" → ")}`);
          cyclic.add(start);
        }
        break;
      }
      chain.push(cur);
      cur = refTarget(tokens.get(cur)?.node.$value);
    }
  }

  const tokensByType: Partial<Record<DTCGType, number>> = {};
  for (const [key, entry] of tokens) {
    if (cyclic.has(key)) continue;
    const type = resolveType(key);
    if (!type) {
      err(key, "type cannot be determined ($type, group $type, or alias target)");
      continue;
    }
    tokensByType[type] = (tokensByType[type] ?? 0) + 1;
    checkValue(`${key}.$value`, type, entry.node.$value);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    tokenCount: tokens.size,
    groupCount: groups.size,
    tokensByType,
  };
}
