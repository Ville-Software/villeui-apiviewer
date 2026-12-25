#!/usr/bin/env node
"use strict";
/**
 * tools/build-apiviewer.js — Ville UI v1.0.0 (`Guadalupe` — Iteration 1) API Viewer Builder
 *
 * Introspects all pure Path B classes, mixins, interfaces, and themes from
 * `../ville/source/class/ville/**` and `../ville/dist/index.cjs`, extracts full JSDoc
 * descriptions, `@example` blocks, `@param`/`@returns` tags, inheritance chains,
 * direct subclasses, mixin inclusions, interface implementations, and Qooxdoo v7.9
 * equivalents (`QX7_TO_VILLEUI_CLASS_MAP.json`), and emits the standalone
 * `ville`-themed API Viewer application into `dist/`:
 *   - `dist/apidata/api-index.json` & `dist/apidata/api-index.js`
 *   - `dist/assets/villeui.css` & `dist/assets/villeui_logo.svg`
 *   - `dist/apiviewer.bundle.js`
 *   - `dist/index.html`
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { runModernWebGuidanceCheck } = require(path.resolve(
  __dirname,
  "../../ville/tools/check-modern-web-guidance.js"
));
const villeuiPlugin = require(path.resolve(
  __dirname,
  "../../ville/tools/vite-plugin-villeui.js"
));
const { buildUiGallery } = require("./ui-components-catalog.js");

const ROOT = path.resolve(__dirname, "..");
const VILLE_REPO = path.resolve(ROOT, "../ville");
const DIST_DIR = path.join(ROOT, "dist");

function walkJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkJsFiles(full, out);
    } else if (ent.name.endsWith(".js")) {
      out.push(full);
    }
  }
  return out;
}

function cleanJsDocBlock(rawBlock) {
  if (!rawBlock) return { description: "", params: [], returnType: null, isOverride: false, isDeprecated: false, examples: [] };
  const lines = rawBlock
    .replace(/^\/\*\*?/, "")
    .replace(/\*\/$/, "")
    .split("\n")
    .map((l) => l.replace(/^\s*\*\s?/, ""));

  const descLines = [];
  const params = [];
  const examples = [];
  let returnType = null;
  let isOverride = false;
  let isDeprecated = false;
  let inExample = false;
  let currentExample = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("@example")) {
      if (currentExample.length > 0) {
        examples.push(currentExample.join("\n").trim());
        currentExample = [];
      }
      inExample = true;
      continue;
    }
    if (trimmed.startsWith("@")) {
      if (inExample && currentExample.length > 0) {
        examples.push(currentExample.join("\n").trim());
        currentExample = [];
      }
      inExample = false;

      if (trimmed.startsWith("@override")) {
        isOverride = true;
      } else if (trimmed.startsWith("@deprecated")) {
        isDeprecated = true;
      } else if (trimmed.startsWith("@param")) {
        const pm = trimmed.match(
          /^@param\s+(?:\{([^}]+)\}\s+)?(\[[^\]]+\]|[a-zA-Z0-9_$.]+)\s*(?:-\s*)?(.*)$/
        );
        if (pm) {
          const rawName = pm[2];
          const optional = rawName.startsWith("[") && rawName.endsWith("]");
          const inner = optional ? rawName.slice(1, -1) : rawName;
          const eqIdx = inner.indexOf("=");
          const pName = eqIdx !== -1 ? inner.slice(0, eqIdx).trim() : inner.trim();
          const defVal = eqIdx !== -1 ? inner.slice(eqIdx + 1).trim() : null;
          params.push({
            name: pName,
            type: pm[1] ? pm[1].trim() : "any",
            optional,
            defaultValue: defVal,
            description: (pm[3] || "").trim()
          });
        }
      } else if (trimmed.startsWith("@returns") || trimmed.startsWith("@return")) {
        const rm = trimmed.match(/^@returns?\s+(?:\{([^}]+)\})?/);
        if (rm && rm[1]) {
          returnType = rm[1].trim();
        }
      }
      continue;
    }

    if (inExample) {
      currentExample.push(line);
    } else {
      descLines.push(line);
    }
  }

  if (inExample && currentExample.length > 0) {
    examples.push(currentExample.join("\n").trim());
  }

  const description = descLines
    .join("\n")
    .trim()
    .replace(/\n{3,}/g, "\n\n");

  return {
    description,
    params,
    returnType,
    isOverride,
    isDeprecated,
    examples: examples.filter(Boolean)
  };
}

function extractBalancedBraceBlock(src, startBraceIdx) {
  let depth = 0;
  let inStr = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = startBraceIdx; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (ch === "\\") {
        i++;
      } else if (ch === inStr) {
        inStr = null;
      }
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
      continue;
    }

    if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return src.slice(startBraceIdx + 1, i);
      }
    }
  }
  return "";
}

function parseTopLevelSection(src, sectionName) {
  const re = new RegExp(`\\b${sectionName}\\s*:\\s*\\{`, "g");
  let m;
  while ((m = re.exec(src)) !== null) {
    const braceIdx = m.index + m[0].length - 1;
    return extractBalancedBraceBlock(src, braceIdx);
  }
  return null;
}

function parseSourceProperties(src) {
  const block = parseTopLevelSection(src, "properties");
  if (!block) return [];
  const props = [];
  let i = 0;
  while (i < block.length) {
    const propMatch = block
      .slice(i)
      .match(/(?:\/\*\*([\s\S]*?)\*\/\s*)?\b([a-zA-Z0-9_$]+)\s*:\s*\{/);
    if (!propMatch) break;
    const relIdx = propMatch.index;
    const propName = propMatch[2];
    const openBracePos = i + relIdx + propMatch[0].length - 1;
    const body = extractBalancedBraceBlock(block, openBracePos);

    const checkMatch = body.match(/\bcheck\s*:\s*(?:"([^"]+)"|'([^']+)'|([a-zA-Z0-9_.]+))/);
    const initMatch = body.match(/\binit\s*:\s*([^,\n}]+)/);
    const eventMatch = body.match(/\bevent\s*:\s*["']([^"']+)["']/);
    const applyMatch = body.match(/\bapply\s*:\s*["']([^"']+)["']/);
    const nullableMatch = body.match(/\bnullable\s*:\s*(true|false)/);
    const themeableMatch = body.match(/\bthemeable\s*:\s*(true|false)/);
    const refineMatch = body.match(/\brefine\s*:\s*(true|false)/);
    const groupMatch = body.match(/\bgroup\s*:\s*\[([^\]]+)\]/);

    props.push({
      name: propName,
      check: checkMatch ? checkMatch[1] || checkMatch[2] || checkMatch[3] : null,
      init: initMatch ? initMatch[1].trim() : undefined,
      event: eventMatch ? eventMatch[1] : null,
      apply: applyMatch ? applyMatch[1] : null,
      nullable: nullableMatch ? nullableMatch[1] === "true" : false,
      themeable: themeableMatch ? themeableMatch[1] === "true" : false,
      refine: refineMatch ? refineMatch[1] === "true" : false,
      group: groupMatch
        ? groupMatch[1]
            .split(",")
            .map((s) => s.trim().replace(/^["']|["']$/g, ""))
            .filter(Boolean)
        : null
    });

    i = openBracePos + body.length + 2;
  }
  return props;
}

function parseSourceEvents(src) {
  const block = parseTopLevelSection(src, "events");
  if (!block) return [];
  const events = [];
  const re = /(?:\/\*\*([\s\S]*?)\*\/\s*)?\b([a-zA-Z0-9_$]+)\s*:\s*["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    const doc = cleanJsDocBlock(m[1]);
    events.push({
      name: m[2],
      type: m[3],
      description: doc.description || ""
    });
  }
  return events;
}

function parseSourceMethods(src) {
  const block = parseTopLevelSection(src, "members");
  if (!block) return [];
  const methods = [];

  let i = 0;
  let pendingDoc = null;

  while (i < block.length) {
    const ws = block.slice(i).match(/^\s+/);
    if (ws) i += ws[0].length;
    if (i >= block.length) break;

    if (block.startsWith("/**", i)) {
      const endDoc = block.indexOf("*/", i);
      if (endDoc !== -1) {
        pendingDoc = block.slice(i, endDoc + 2);
        i = endDoc + 2;
        continue;
      }
    }
    if (block.startsWith("/*", i)) {
      const endComment = block.indexOf("*/", i);
      if (endComment !== -1) {
        i = endComment + 2;
        continue;
      }
    }
    if (block.startsWith("//", i)) {
      const nl = block.indexOf("\n", i);
      i = nl === -1 ? block.length : nl + 1;
      continue;
    }

    const memberSlice = block.slice(i);
    const fnMatch = memberSlice.match(
      /^(?:async\s+)?([a-zA-Z0-9_$]+)\s*(?::\s*(?:async\s+)?function\s*)?\(([^)]*)\)\s*\{/
    );
    if (fnMatch) {
      const mName = fnMatch[1];
      const rawArgs = fnMatch[2].trim();
      const openBraceIdx = i + fnMatch[0].length - 1;
      const fnBody = extractBalancedBraceBlock(block, openBraceIdx);
      const parsedDoc = cleanJsDocBlock(pendingDoc);
      pendingDoc = null;

      if (!mName.startsWith("__")) {
        const argList = rawArgs
          ? rawArgs
              .split(",")
              .map((a) => {
                const parts = a.trim().split("=");
                const pName = parts[0].trim();
                const docParam = parsedDoc.params.find((p) => p.name === pName);
                return {
                  name: pName,
                  type: docParam ? docParam.type : "any",
                  optional: parts.length > 1 || (docParam ? docParam.optional : false),
                  defaultValue: parts.length > 1 ? parts[1].trim() : null,
                  description: docParam ? docParam.description : ""
                };
              })
              .filter((p) => p.name)
          : [];

        methods.push({
          name: mName,
          visibility: mName.startsWith("_") ? "protected" : "public",
          params: argList,
          returnType: parsedDoc.returnType || "void",
          description: parsedDoc.description || "",
          isDeprecated: Boolean(parsedDoc.isDeprecated),
          isOverride:
            parsedDoc.isOverride ||
            /\bsuper\.[a-zA-Z0-9_$]+\s*\(/.test(fnBody) ||
            /\bthis\.base\s*\(\s*arguments/.test(fnBody)
        });
      }

      i = openBraceIdx + fnBody.length + 2;
      if (block[i] === ",") i++;
      continue;
    }

    // Field assignment (`__foo: null,`)
    const fieldMatch = memberSlice.match(/^([a-zA-Z0-9_$]+)\s*:\s*/);
    if (fieldMatch) {
      pendingDoc = null;
      i += fieldMatch[0].length;
      if (block[i] === "{") {
        const inner = extractBalancedBraceBlock(block, i);
        i += inner.length + 2;
      } else {
        const commaIdx = block.indexOf(",", i);
        const nlIdx = block.indexOf("\n", i);
        if (commaIdx !== -1 && (nlIdx === -1 || commaIdx < nlIdx)) {
          i = commaIdx + 1;
        } else if (nlIdx !== -1) {
          i = nlIdx + 1;
        } else {
          break;
        }
      }
      continue;
    }

    i++;
  }

  return methods;
}

function parseSourceConstructor(src) {
  const m = src.match(
    /\bconstruct\s*(?::\s*function\s*)?\(([^)]*)\)\s*\{/
  );
  if (!m) return null;
  let rawDocBlock = null;
  const beforeCtor = src.slice(0, m.index).trimEnd();
  if (beforeCtor.endsWith("*/")) {
    const lastStart = beforeCtor.lastIndexOf("/**");
    if (lastStart !== -1) {
      const candidate = beforeCtor.slice(lastStart);
      // Ensure this single JSDoc block does not contain an earlier closing '*/'
      if (candidate.indexOf("*/") === candidate.length - 2) {
        rawDocBlock = candidate;
      }
    }
  }
  const parsedDoc = cleanJsDocBlock(rawDocBlock);
  const rawArgs = m[1].trim();
  const argList = rawArgs
    ? rawArgs
        .split(",")
        .map((a) => {
          const parts = a.trim().split("=");
          const pName = parts[0].trim();
          const docParam = parsedDoc.params.find((p) => p.name === pName);
          return {
            name: pName,
            type: docParam ? docParam.type : "any",
            optional: parts.length > 1 || (docParam ? docParam.optional : false),
            defaultValue:
              parts.length > 1
                ? parts[1].trim()
                : docParam
                ? docParam.defaultValue
                : null,
            description: docParam ? docParam.description : ""
          };
        })
        .filter((p) => p.name)
    : [];

  return {
    description: parsedDoc.description || "",
    params: argList
  };
}

function parseSourceStatics(src) {
  const block = parseTopLevelSection(src, "statics");
  if (!block) return [];
  const statics = [];
  const lines = block.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
    const fnMatch = trimmed.match(/^(?:async\s+)?([a-zA-Z0-9_$]+)\s*\(([^)]*)\)\s*\{/);
    if (fnMatch && !fnMatch[1].startsWith("__")) {
      statics.push({
        name: fnMatch[1],
        kind: "method",
        params: fnMatch[2]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      });
      continue;
    }
    const constMatch = trimmed.match(/^([A-Z0-9_]+)\s*:\s*([^,]+),?$/);
    if (constMatch) {
      statics.push({
        name: constMatch[1],
        kind: "constant",
        value: constMatch[2].trim()
      });
    }
  }
  return statics;
}

function replaceBalancedSuperCalls(src, patternRe, buildReplacement) {
  let out = "";
  let lastIdx = 0;
  patternRe.lastIndex = 0;
  let match;
  while ((match = patternRe.exec(src)) !== null) {
    const openParenIdx = patternRe.lastIndex - 1;
    let depth = 1;
    let i = openParenIdx + 1;
    let inStr = null;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (inStr) {
        if (ch === "\\") i++;
        else if (ch === inStr) inStr = null;
      } else {
        if (ch === '"' || ch === "'" || ch === "`") inStr = ch;
        else if (ch === "(") depth++;
        else if (ch === ")") depth--;
      }
      i++;
    }
    if (depth === 0) {
      const innerArgs = src.slice(openParenIdx + 1, i - 1).trim();
      out += src.slice(lastIdx, match.index) + buildReplacement(match, innerArgs);
      lastIdx = i;
      patternRe.lastIndex = i;
    }
  }
  out += src.slice(lastIdx);
  return out;
}

function transpileClassFile(srcText) {
  const stripped = srcText
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  const extMatch = stripped.match(/\bextend\s*:\s*([a-zA-Z0-9_.]+)/);
  const superClass = extMatch ? extMatch[1] : "qx.core.Object";

  let res = replaceBalancedSuperCalls(
    srcText,
    /\bsuper\.([a-zA-Z0-9_$]+)\s*\(/g,
    (m, innerArgs) =>
      innerArgs.length > 0
        ? `${superClass}.prototype.${m[1]}.call(this, ${innerArgs})`
        : `${superClass}.prototype.${m[1]}.call(this)`
  );
  res = replaceBalancedSuperCalls(
    res,
    /\bsuper\s*\(/g,
    (_m, innerArgs) =>
      innerArgs.length > 0
        ? `${superClass}.call(this, ${innerArgs})`
        : `${superClass}.call(this)`
  );
  return res;
}

async function buildApiViewer() {
  fs.mkdirSync(path.join(DIST_DIR, "apidata"), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, "assets"), { recursive: true });

  // 1. Load QX7_TO_VILLEUI_CLASS_MAP.json for bidirectional Qooxdoo v7.9 alias badges
  const mapPath = path.join(VILLE_REPO, "llms/migration/QX7_TO_VILLEUI_CLASS_MAP.json");
  const qxMapRaw = fs.existsSync(mapPath)
    ? JSON.parse(fs.readFileSync(mapPath, "utf8"))
    : { classes: {} };
  const qxToVille = {};
  const villeToQx = {};
  for (const [qxName, entry] of Object.entries(qxMapRaw.classes || {})) {
    const target = typeof entry === "string" ? entry : entry.target;
    if (target) {
      qxToVille[qxName] = target;
      if (!villeToQx[target]) {
        villeToQx[target] = qxName;
      }
    }
  }

  // 2. Scan all source files in ../ville/source/class/ville/**
  const sourceClassRoot = path.join(VILLE_REPO, "source/class/ville");
  const jsFiles = walkJsFiles(sourceClassRoot);
  const classes = {};

  for (const file of jsFiles) {
    const relFromSource = path.relative(path.join(VILLE_REPO, "source/class"), file);
    const dottedFromPath = relFromSource.replace(/\\/g, "/").replace(/\.js$/, "").replace(/\//g, ".");
    const rawSrc = fs.readFileSync(file, "utf8");

    const stripped = rawSrc
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");

    const defMatch = stripped.match(
      /\b(?:qx|ville)\.(Class|Mixin|Interface|Theme)\.define\s*\(\s*["']([^"']+)["']/
    );
    const kindWord = defMatch ? defMatch[1].toLowerCase() : "class";
    const fullClassName = defMatch ? defMatch[2] : dottedFromPath;
    const parts = fullClassName.split(".");
    const shortName = parts[parts.length - 1];
    const packageName = parts.slice(0, -1).join(".");

    // Top-level JSDoc comment right before qx.Class.define (or top of file)
    const rawDefIdx = defMatch ? rawSrc.indexOf(defMatch[0]) : -1;
    const beforeDef = rawDefIdx !== -1 ? rawSrc.slice(0, rawDefIdx) : rawSrc;
    const docMatches = Array.from(beforeDef.matchAll(/\/\*\*([\s\S]*?)\*\//g));
    const topDoc =
      docMatches.length > 0
        ? cleanJsDocBlock(docMatches[docMatches.length - 1][0])
        : { description: "", examples: [] };

    const classTypeMatch = stripped.match(/\btype\s*:\s*["'](abstract|static|singleton)["']/);
    const classType = kindWord === "class" && classTypeMatch ? classTypeMatch[1] : null;

    const extMatch = stripped.match(/\bextend\s*:\s*([a-zA-Z0-9_.]+)/);
    const extendsName = extMatch ? extMatch[1].replace(/^qx\./, "ville.") : null;

    const incMatch = stripped.match(/\binclude\s*:\s*(?:\[([^\]]*)\]|([a-zA-Z0-9_.]+))/);
    const includeList = incMatch
      ? (incMatch[1] !== undefined ? incMatch[1] : incMatch[2])
          .split(",")
          .map((s) => s.trim().replace(/^qx\./, "ville."))
          .filter(Boolean)
      : [];

    const impMatch = stripped.match(/\bimplement\s*:\s*(?:\[([^\]]*)\]|([a-zA-Z0-9_.]+))/);
    const implementList = impMatch
      ? (impMatch[1] !== undefined ? impMatch[1] : impMatch[2])
          .split(",")
          .map((s) => s.trim().replace(/^qx\./, "ville."))
          .filter(Boolean)
      : [];

    const props = parseSourceProperties(rawSrc);
    const events = parseSourceEvents(rawSrc);
    const methods = parseSourceMethods(rawSrc);
    const ctor = parseSourceConstructor(rawSrc);
    const statics = parseSourceStatics(rawSrc);

    const appProp = props.find((p) => p.name === "appearance" && p.init);
    const appearanceSelector = appProp
      ? String(appProp.init).replace(/^["']|["']$/g, "")
      : null;

    const tagMatch =
      rawSrc.match(/new\s+ville\.html\.(?:Element|Input)\s*\(\s*["']([a-zA-Z0-9-]+)["']/) ||
      rawSrc.match(/super\s*\(\s*["']([a-z0-9-]+)["']\s*\)/);
    const semanticTag = tagMatch ? tagMatch[1] : null;

    const autoQxCandidate = fullClassName.replace(/^ville\./, "qx.");
    const qxEquivalent =
      villeToQx[fullClassName] ||
      (qxToVille[autoQxCandidate] ? autoQxCandidate : null);

    classes[fullClassName] = {
      name: fullClassName,
      shortName,
      packageName,
      type: kindWord,
      classType,
      sourcePath: `source/class/${relFromSource.replace(/\\/g, "/")}`,
      description: topDoc.description,
      examples: topDoc.examples,
      extends: extendsName,
      include: includeList,
      implement: implementList,
      childClasses: [],
      mixedInto: [],
      implementedBy: [],
      qxEquivalent,
      appearanceSelector,
      semanticTag,
      construct: ctor,
      properties: props,
      events,
      methods,
      statics
    };
  }

  // 2b. Inject core runtime kernel primitives from `source/resource/ville/core/ville-kernel.js`
  const kernelSpecs = [
    {
      name: "ville.Bootstrap",
      qx: "qx.Bootstrap",
      description: "Low-level class and bootstrap registry provided by `ville-kernel.js`. Supports `define()`, `extendClass()`, `getByName()`, and runtime class introspection before full OOP initialization.",
      statics: [
        { name: "define", kind: "method", params: ["name", "config"] },
        { name: "getByName", kind: "method", params: ["name"] },
        { name: "getClass", kind: "method", params: ["value"] }
      ]
    },
    {
      name: "ville.Class",
      qx: "qx.Class",
      description: "Core OOP class definition engine provided by `ville-kernel.js`. Implements `define(name, config)` with single inheritance (`extend`), `include` (mixins), `implement` (interfaces), `properties`, `events`, `statics`, `members`, `construct`, `destruct`, and `defer`.",
      statics: [
        { name: "define", kind: "method", params: ["name", "config"] },
        { name: "getByName", kind: "method", params: ["name"] },
        { name: "isDefined", kind: "method", params: ["name"] },
        { name: "isSubClassOf", kind: "method", params: ["clazz", "superClass"] },
        { name: "include", kind: "method", params: ["clazz", "mixin"] },
        { name: "patch", kind: "method", params: ["clazz", "mixin"] },
        { name: "hasInterface", kind: "method", params: ["clazz", "iface"] },
        { name: "hasMixin", kind: "method", params: ["clazz", "mixin"] }
      ]
    },
    {
      name: "ville.Mixin",
      qx: "qx.Mixin",
      description: "Core reusable trait engine provided by `ville-kernel.js`. Defines composable `properties`, `events`, and `members` mixed into classes via `include`.",
      statics: [
        { name: "define", kind: "method", params: ["name", "config"] },
        { name: "getByName", kind: "method", params: ["name"] },
        { name: "isDefined", kind: "method", params: ["name"] }
      ]
    },
    {
      name: "ville.Interface",
      qx: "qx.Interface",
      description: "Core interface contract engine provided by `ville-kernel.js`. Declares required `properties`, `events`, and `members` enforced when a class declares `implement`.",
      statics: [
        { name: "define", kind: "method", params: ["name", "config"] },
        { name: "getByName", kind: "method", params: ["name"] },
        { name: "isDefined", kind: "method", params: ["name"] },
        { name: "assert", kind: "method", params: ["clazz", "iface"] }
      ]
    },
    {
      name: "ville.Theme",
      qx: "qx.Theme",
      description: "Core theme definition registry provided by `ville-kernel.js`. Registers meta, color, font, decoration, and appearance themes for dynamic runtime switching.",
      statics: [
        { name: "define", kind: "method", params: ["name", "config"] },
        { name: "getByName", kind: "method", params: ["name"] },
        { name: "isDefined", kind: "method", params: ["name"] }
      ]
    },
    {
      name: "ville.core.Object",
      qx: "qx.core.Object",
      description: "Root base class for all Ville UI objects and widgets in `ville-kernel.js`. Provides hash code identity, property `get()`/`set()`/`reset()`, event listeners (`addListener`, `removeListener`, `fireDataEvent`), single-value data binding (`bind`), and deterministic `dispose()` lifecycle management.",
      methods: [
        { name: "set", visibility: "public", params: [{ name: "mapOrKey", type: "Object|string" }, { name: "value", type: "any", optional: true }], returnType: "this", description: "Sets one or more property values." },
        { name: "get", visibility: "public", params: [{ name: "prop", type: "string" }], returnType: "any", description: "Returns the current value of a declared property." },
        { name: "reset", visibility: "public", params: [{ name: "prop", type: "string" }], returnType: "void", description: "Resets a property back to its init value." },
        { name: "addListener", visibility: "public", params: [{ name: "type", type: "string" }, { name: "listener", type: "Function" }, { name: "self", type: "Object", optional: true }], returnType: "string", description: "Registers an event listener and returns its listener ID." },
        { name: "addListenerOnce", visibility: "public", params: [{ name: "type", type: "string" }, { name: "listener", type: "Function" }, { name: "self", type: "Object", optional: true }], returnType: "string", description: "Registers a one-time event listener." },
        { name: "removeListener", visibility: "public", params: [{ name: "type", type: "string" }, { name: "listener", type: "Function" }, { name: "self", type: "Object", optional: true }], returnType: "boolean", description: "Removes a registered event listener." },
        { name: "fireEvent", visibility: "public", params: [{ name: "type", type: "string" }], returnType: "boolean", description: "Dispatches a simple event." },
        { name: "fireDataEvent", visibility: "public", params: [{ name: "type", type: "string" }, { name: "data", type: "any" }, { name: "oldData", type: "any", optional: true }], returnType: "boolean", description: "Dispatches a data event with payload." },
        { name: "bind", visibility: "public", params: [{ name: "sourcePropertyChain", type: "string" }, { name: "targetObject", type: "ville.core.Object" }, { name: "targetProperty", type: "string" }, { name: "options", type: "Object", optional: true }], returnType: "string", description: "Binds a source property path to a target object's property." },
        { name: "toHashCode", visibility: "public", params: [], returnType: "string", description: "Returns the unique runtime hash code for this instance." },
        { name: "isDisposed", visibility: "public", params: [], returnType: "boolean", description: "Returns true if this instance has been disposed." },
        { name: "dispose", visibility: "public", params: [], returnType: "void", description: "Disposes the object, cleans up listeners/bindings, and invokes destruct." }
      ]
    },
    {
      name: "ville.core.ObjectRegistry",
      qx: "qx.core.ObjectRegistry",
      description: "Central hash-code registry for active `ville.core.Object` instances in `ville-kernel.js`.",
      statics: [
        { name: "register", kind: "method", params: ["obj"] },
        { name: "unregister", kind: "method", params: ["obj"] },
        { name: "fromHashCode", kind: "method", params: ["hash"] },
        { name: "toHashCode", kind: "method", params: ["obj"] }
      ]
    },
    {
      name: "ville.core.Property",
      qx: "qx.core.Property",
      description: "Runtime property engine in `ville-kernel.js` that synthesizes `get*`, `set*`, `reset*`, `init*`, `is*`, and `toggle*` accessors, type checking, `apply` hooks, and change events.",
      statics: [
        { name: "attachMethods", kind: "method", params: ["clazz", "name", "config"] },
        { name: "executeOptimizedGetter", kind: "method", params: ["instance", "clazz", "name"] },
        { name: "executeOptimizedSetter", kind: "method", params: ["instance", "clazz", "name", "args"] }
      ]
    },
    {
      name: "ville.core.MEvent",
      qx: "qx.core.MEvent",
      description: "Core event-dispatching mixin baked into `ville.core.Object` inside `ville-kernel.js`."
    },
    {
      name: "ville.core.Environment",
      qx: "qx.core.Environment",
      description: "Feature-detection and runtime environment flag store in `ville-kernel.js` (`get`, `add`, `select`).",
      statics: [
        { name: "get", kind: "method", params: ["key"] },
        { name: "add", kind: "method", params: ["key", "check"] },
        { name: "select", kind: "method", params: ["key", "values"] }
      ]
    },
    {
      name: "ville.core.Assert",
      qx: "qx.core.Assert",
      description: "Runtime assertion helpers (`assert`, `assertTrue`, `assertEquals`, `assertString`, `assertFunction`, `assertObject`, etc.) provided by `ville-kernel.js`."
    },
    {
      name: "ville.core.Init",
      qx: "qx.core.Init",
      description: "Application lifecycle singleton holder in `ville-kernel.js` providing `getApplication()` and `setApplication()`."
    },
    {
      name: "ville.core.IDisposable",
      qx: "qx.core.IDisposable",
      description: "Core disposable contract (`dispose()`, `isDisposed()`) defined in `ville-kernel.js`."
    },
    {
      name: "ville.core.TrustedTypes",
      qx: null,
      description: "Baseline 2026 Trusted Types API bridge (`STRAT-SEC-01`) in `ville-kernel.js`. Lazily creates the `\"ville-ui\"` policy, preserves caller-owned `TrustedHTML`/`TrustedScriptURL` values untouched, validates script URLs, supports pluggable sanitizers and progressive `Element.prototype.setHTML()`, and falls back safely on pre-2026 browsers.",
      statics: [
        { name: "isSupported", kind: "method", params: [] },
        { name: "isHTML", kind: "method", params: ["value"] },
        { name: "isScriptURL", kind: "method", params: ["value"] },
        { name: "setPolicyName", kind: "method", params: ["name"] },
        { name: "setPolicy", kind: "method", params: ["policy"] },
        { name: "setSanitizer", kind: "method", params: ["fn"] },
        { name: "setScriptUrlValidator", kind: "method", params: ["fn"] },
        { name: "createHTML", kind: "method", params: ["input"] },
        { name: "createScriptURL", kind: "method", params: ["url"] },
        { name: "setHTML", kind: "method", params: ["domEl", "value", "options"] }
      ]
    },
    {
      name: "ville.data.MBinding",
      qx: "qx.data.MBinding",
      description: "Single-value data binding mixin (`bind`, `removeBinding`, `removeAllBindings`) included on `ville.core.Object` in `ville-kernel.js`."
    },
    {
      name: "ville.data.SingleValueBinding",
      qx: "qx.data.SingleValueBinding",
      description: "Reactive property-chain binding engine in `ville-kernel.js` supporting nested paths, converters, and automatic listener teardown.",
      statics: [
        { name: "bind", kind: "method", params: ["source", "sourcePath", "target", "targetPath", "options"] },
        { name: "removeBindingFromObject", kind: "method", params: ["source", "id"] },
        { name: "removeAllBindingsForObject", kind: "method", params: ["obj"] }
      ]
    },
    {
      name: "ville.data.Array",
      qx: "qx.data.Array",
      extends: "ville.core.Object",
      description: "Observable array data structure in `ville-kernel.js` firing `change` and `changeLength` events for reactive lists, tables, and controllers."
    },
    {
      name: "ville.data.IListData",
      qx: "qx.data.IListData",
      description: "Core observable list interface implemented by `ville.data.Array` in `ville-kernel.js`."
    },
    {
      name: "ville.io.PartLoader",
      qx: "qx.io.PartLoader",
      description: "Lightweight part-loading compatibility shim provided by `ville-kernel.js`."
    },
    {
      name: "ville.theme.manager.Appearance",
      qx: "qx.theme.manager.Appearance",
      description: "Runtime appearance resolver singleton in `ville-kernel.js` bridging widget appearance IDs and states to theme styles."
    },
    {
      name: "ville.util.AliasManager",
      qx: "qx.util.AliasManager",
      description: "Resource alias resolver singleton provided by `ville-kernel.js`."
    },
    {
      name: "ville.util.ResourceManager",
      qx: "qx.util.ResourceManager",
      description: "Asset/resource URI lookup singleton provided by `ville-kernel.js`."
    },
    {
      name: "ville.util.DeferredCall",
      qx: "qx.util.DeferredCall",
      description: "Microtask/frame-coalesced deferred callback scheduler provided by `ville-kernel.js`."
    },
    {
      name: "ville.util.PropertyUtil",
      qx: "qx.util.PropertyUtil",
      description: "Property introspection utilities (`getProperties`, `getAllProperties`, `getInitValue`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.util.OOUtil",
      qx: "qx.util.OOUtil",
      description: "Object-oriented reflection utilities (`getPropertyDefinition`, `hasInterface`, `hasMixin`, `supportsEvent`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.util.Delegate",
      qx: "qx.util.Delegate",
      description: "Delegate helper utility (`getMethod`, `containsMethod`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.util.DisposeUtil",
      qx: "qx.util.DisposeUtil",
      description: "Batch disposal utilities (`disposeArray`, `disposeMap`, `disposeObjects`, `destroyContainer`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.application.IApplication",
      qx: "qx.application.IApplication",
      description: "Application lifecycle contract (`main()`, `finalize()`, `close()`, `terminate()`) defined in `ville-kernel.js`."
    },
    {
      name: "ville.lang.Array",
      qx: "qx.lang.Array",
      description: "Array helper utilities (`clone`, `contains`, `remove`, `insertAt`, `equals`, `unique`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.lang.Number",
      qx: "qx.lang.Number",
      description: "Numeric helper utilities (`isInRange`, `limit`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.lang.Object",
      qx: "qx.lang.Object",
      description: "Plain-object helper utilities (`clone`, `mergeWith`, `isEmpty`, `getKeys`, `getValues`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.lang.Type",
      qx: "qx.lang.Type",
      description: "Runtime type-checking utilities (`getClass`, `isString`, `isArray`, `isObject`, `isFunction`, `isBoolean`, `isNumber`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.lang.Function",
      qx: "qx.lang.Function",
      description: "Function binding and throttling utilities (`bind`, `curry`, `delay`, `create`) provided by `ville-kernel.js`."
    },
    {
      name: "ville.lang.String",
      qx: "qx.lang.String",
      description: "String formatting and escaping utilities (`firstUp`, `firstLow`, `camelCase`, `hyphenate`, `escapeHtml`, `stripTags`) provided by `ville-kernel.js`."
    }
  ];

  for (const spec of kernelSpecs) {
    if (classes[spec.name]) continue;
    const parts = spec.name.split(".");
    const shortName = parts[parts.length - 1];
    const packageName = parts.slice(0, -1).join(".");
    if (spec.qx && !qxToVille[spec.qx]) {
      qxToVille[spec.qx] = spec.name;
    }
    classes[spec.name] = {
      name: spec.name,
      shortName,
      packageName,
      type: "kernel",
      classType: null,
      sourcePath: "source/resource/ville/core/ville-kernel.js",
      description: spec.description,
      examples: [],
      extends: spec.extends || null,
      include: [],
      implement: [],
      childClasses: [],
      mixedInto: [],
      implementedBy: [],
      qxEquivalent: spec.qx || null,
      appearanceSelector: null,
      semanticTag: null,
      construct: null,
      properties: [],
      events: [],
      methods: spec.methods || [],
      statics: spec.statics || []
    };
  }

  // 3. Populate reverse inheritance & relationship graphs (`childClasses`, `mixedInto`, `implementedBy`)
  for (const info of Object.values(classes)) {
    if (info.extends && classes[info.extends]) {
      classes[info.extends].childClasses.push(info.name);
    }
    for (const mixName of info.include) {
      if (classes[mixName]) {
        classes[mixName].mixedInto.push(info.name);
      }
    }
    for (const ifaceName of info.implement) {
      if (classes[ifaceName]) {
        classes[ifaceName].implementedBy.push(info.name);
      }
    }
  }

  for (const info of Object.values(classes)) {
    info.childClasses.sort();
    info.mixedInto.sort();
    info.implementedBy.sort();
  }

  const indexPayload = {
    version: "1.0.0",
    release: "Guadalupe",
    theme: "ville",
    totalClasses: Object.keys(classes).length,
    classes,
    qxMap: qxToVille,
    uiGallery: buildUiGallery(classes)
  };

  // 4. Write API Index JSON & JS payload
  const jsonStr = JSON.stringify(indexPayload, null, 2);
  fs.writeFileSync(path.join(DIST_DIR, "apidata/api-index.json"), jsonStr, "utf8");
  fs.writeFileSync(
    path.join(DIST_DIR, "apidata/api-index.js"),
    `globalThis.__VILLE_API_INDEX__ = ${jsonStr};\n`,
    "utf8"
  );

  // 5. Copy Flagship Green `villeui.css` & `villeui_logo.svg` into `dist/assets/`
  const cssSrc = path.join(VILLE_REPO, "dist/villeui.css");
  const esmManifestSrc = path.join(VILLE_REPO, "dist/esm/manifest.json");
  if (!fs.existsSync(cssSrc) || !fs.existsSync(esmManifestSrc)) {
    const { buildCorePackage } = require(path.join(
      VILLE_REPO,
      "tools/build-core-package.js"
    ));
    const prevCwd = process.cwd();
    try {
      process.chdir(VILLE_REPO);
      buildCorePackage();
    } finally {
      process.chdir(prevCwd);
    }
  }
  fs.copyFileSync(cssSrc, path.join(DIST_DIR, "assets/villeui.css"));

  const logoSrc = path.join(
    VILLE_REPO,
    "source/resource/ville/images/villeui_logo.svg"
  );
  if (fs.existsSync(logoSrc)) {
    fs.copyFileSync(logoSrc, path.join(DIST_DIR, "assets/villeui_logo.svg"));
  }

  // 6. Bundle ONLY the used `@villeui/core` widgets + `ville` theme + `villeapiviewer.*` via Vite + `@villeui/core/vite`
  //    Fetches `./apidata/api-index.json` asynchronously on browser boot instead of inlining 1.36 MB JSON into JS.
  const { build: viteBuild } = await import("vite");
  const tmpEntryDir = fs.mkdtempSync(path.join(os.tmpdir(), "ville-apiviewer-vite-"));
  const kernelEsm = path.join(VILLE_REPO, "dist/esm/kernel.js").replace(/\\/g, "/");
  const metaEsm = path.join(VILLE_REPO, "dist/esm/ui/theme/manager/Meta.js").replace(/\\/g, "/");
  const villeThemeEsm = path.join(VILLE_REPO, "dist/esm/themes/ville.js").replace(/\\/g, "/");

  const appClassFiles = [
    "source/class/villeapiviewer/dao/ApiIndex.js",
    "source/class/villeapiviewer/ui/PackageTree.js",
    "source/class/villeapiviewer/ui/ClassViewer.js",
    "source/class/villeapiviewer/Application.js"
  ];

  const entryCode = [
    `import { ville, qx } from "${kernelEsm}";`,
    `import __Meta from "${metaEsm}";`,
    `import __VilleTheme from "${villeThemeEsm}";`,
    `qx.$$keep(__Meta, __VilleTheme);`,
    `if (__Meta && __VilleTheme) __Meta.getInstance().setTheme(__VilleTheme);`,
    ...appClassFiles.map((rel) => `import "${path.join(ROOT, rel).replace(/\\/g, "/")}";`),
    `if (typeof document !== "undefined" && typeof window !== "undefined") {`,
    `  const boot = async () => {`,
    `    if (!globalThis.__VILLE_API_INDEX__ && typeof fetch === "function") {`,
    `      const resp = await fetch("./apidata/api-index.json");`,
    `      if (!resp.ok) throw new Error("Failed to load ./apidata/api-index.json (" + resp.status + ")");`,
    `      globalThis.__VILLE_API_INDEX__ = await resp.json();`,
    `    }`,
    `    const app = new globalThis.villeapiviewer.Application();`,
    `    if (globalThis.qx?.core?.Init) {`,
    `      globalThis.qx.core.Init.__application = app;`,
    `      if (typeof globalThis.qx.core.Init.setApplication === "function") {`,
    `        globalThis.qx.core.Init.setApplication(app);`,
    `      }`,
    `    }`,
    `    app.main();`,
    `  };`,
    `  if (document.readyState === "loading") {`,
    `    document.addEventListener("DOMContentLoaded", () => { boot().catch(console.error); }, { once: true });`,
    `  } else {`,
    `    boot().catch(console.error);`,
    `  }`,
    `}`,
    `export { ville, qx };`,
    `export const villeapiviewer = globalThis.villeapiviewer;`,
    ``
  ].join("\n");

  const entryFile = path.join(tmpEntryDir, "apiviewer.entry.js");
  fs.writeFileSync(entryFile, entryCode, "utf8");

  try {
    await viteBuild({
      root: ROOT,
      configFile: false,
      logLevel: "silent",
      plugins: [
        villeuiPlugin({
          theme: null,
          classRoots: ["source/class"],
          compatQx7Super: true
        })
      ],
      build: {
        outDir: DIST_DIR,
        emptyOutDir: false,
        sourcemap: true,
        minify: "esbuild",
        rollupOptions: {
          input: entryFile,
          preserveEntrySignatures: "exports-only",
          output: {
            format: "es",
            entryFileNames: "apiviewer.bundle.js",
            inlineDynamicImports: true
          }
        }
      }
    });
  } finally {
    fs.rmSync(tmpEntryDir, { recursive: true, force: true });
  }

  const bundleBuf = fs.readFileSync(path.join(DIST_DIR, "apiviewer.bundle.js"));
  const bundleGzKb = (zlib.gzipSync(bundleBuf, { level: 9 }).length / 1024).toFixed(1);
  const bundleRawKb = (bundleBuf.length / 1024).toFixed(1);

  // 7. Emit `dist/index.html` (`ville` theme shell with pre-paint localStorage Light/Dark restore,
  //    seamless header border, and `ville` theme nav-tree sidebar styling)
  const indexHtml = [
    `<!DOCTYPE html>`,
    `<html lang="en" data-ville-theme="ville" data-mantine-color-scheme="light" data-theme="light" class="light">`,
    `<head>`,
    `  <meta charset="utf-8">`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1.0">`,
    `  <title>Ville UI v1.0.0 API Viewer — ${indexPayload.totalClasses} Classes &amp; Kernel (ville Theme)</title>`,
    `  <link rel="icon" type="image/svg+xml" href="./assets/villeui_logo.svg">`,
    `  <script>`,
    `    (function () {`,
    `      try {`,
    `        var saved = localStorage.getItem("ville_apiviewer_color_scheme");`,
    `        var dark = saved === "dark" || (!saved && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);`,
    `        var scheme = dark ? "dark" : "light";`,
    `        var root = document.documentElement;`,
    `        root.setAttribute("data-mantine-color-scheme", scheme);`,
    `        root.setAttribute("data-theme", scheme);`,
    `        root.classList.toggle("dark", dark);`,
    `        root.classList.toggle("light", !dark);`,
    `      } catch (_) {}`,
    `    })();`,
    `  </script>`,
    `  <link rel="stylesheet" href="./assets/villeui.css">`,
    `  <style>`,
    `    :root {`,
    `      --api-bg: var(--background, #f8fafc);`,
    `      --api-surface: var(--surface, #ffffff);`,
    `      --api-surface-subtle: var(--surface-secondary, #f4f4f5);`,
    `      --api-border: var(--border, #e4e4e7);`,
    `      --api-text: var(--foreground, #18181b);`,
    `      --api-text-muted: var(--muted-foreground, #52525b);`,
    `      --api-accent: var(--accent, #2b932e);`,
    `      --api-accent-soft: var(--accent-soft, rgba(43, 147, 46, 0.14));`,
    `      --api-type-class: #2b932e;`,
    `      --api-type-class-soft: rgba(43, 147, 46, 0.12);`,
    `      --api-type-abstract: #0d9488;`,
    `      --api-type-abstract-soft: rgba(13, 148, 136, 0.12);`,
    `      --api-type-static: #2563eb;`,
    `      --api-type-static-soft: rgba(37, 99, 235, 0.11);`,
    `      --api-type-singleton: #ca8a04;`,
    `      --api-type-singleton-soft: rgba(202, 138, 4, 0.13);`,
    `      --api-type-mixin: #9333ea;`,
    `      --api-type-mixin-soft: rgba(147, 51, 234, 0.11);`,
    `      --api-type-interface: #0284c7;`,
    `      --api-type-interface-soft: rgba(2, 132, 199, 0.11);`,
    `      --api-type-theme: #e11d48;`,
    `      --api-type-theme-soft: rgba(225, 29, 72, 0.11);`,
    `      --api-type-kernel: #ea580c;`,
    `      --api-type-kernel-soft: rgba(234, 88, 12, 0.12);`,
    `      --api-vis-public: #15803d;`,
    `      --api-vis-public-soft: rgba(43, 147, 46, 0.12);`,
    `      --api-vis-protected: #b45309;`,
    `      --api-vis-protected-soft: rgba(217, 119, 6, 0.12);`,
    `      --api-vis-private: #b91c1c;`,
    `      --api-vis-private-soft: rgba(220, 38, 38, 0.10);`,
    `      --api-vis-static: #1d4ed8;`,
    `      --api-vis-static-soft: rgba(37, 99, 235, 0.11);`,
    `      --api-vis-inherited: #52525b;`,
    `      --api-vis-inherited-soft: rgba(113, 113, 122, 0.12);`,
    `      --api-vis-override: #7e22ce;`,
    `      --api-vis-override-soft: rgba(147, 51, 234, 0.11);`,
    `      --api-vis-deprecated: #71717a;`,
    `      --api-vis-deprecated-soft: rgba(113, 113, 122, 0.12);`,
    `    }`,
    `    html.dark,`,
    `    html[data-mantine-color-scheme="dark"] {`,
    `      --api-bg: var(--background, #0a0a0b);`,
    `      --api-surface: var(--surface, #121214);`,
    `      --api-surface-subtle: var(--surface-secondary, #18181b);`,
    `      --api-border: var(--border, #27272a);`,
    `      --api-text: var(--foreground, #f4f4f5);`,
    `      --api-text-muted: var(--muted-foreground, #a1a1aa);`,
    `      --api-accent: var(--accent, #48cd4a);`,
    `      --api-accent-soft: var(--accent-soft, rgba(72, 205, 74, 0.16));`,
    `      --api-type-class: #48cd4a;`,
    `      --api-type-class-soft: rgba(74, 222, 128, 0.14);`,
    `      --api-type-abstract: #2dd4bf;`,
    `      --api-type-abstract-soft: rgba(45, 212, 191, 0.14);`,
    `      --api-type-static: #60a5fa;`,
    `      --api-type-static-soft: rgba(96, 165, 250, 0.14);`,
    `      --api-type-singleton: #facc15;`,
    `      --api-type-singleton-soft: rgba(250, 204, 21, 0.14);`,
    `      --api-type-mixin: #c084fc;`,
    `      --api-type-mixin-soft: rgba(192, 132, 252, 0.14);`,
    `      --api-type-interface: #38bdf8;`,
    `      --api-type-interface-soft: rgba(56, 189, 248, 0.14);`,
    `      --api-type-theme: #fb7185;`,
    `      --api-type-theme-soft: rgba(251, 113, 133, 0.14);`,
    `      --api-type-kernel: #fb923c;`,
    `      --api-type-kernel-soft: rgba(251, 146, 60, 0.15);`,
    `      --api-vis-public: #4ade80;`,
    `      --api-vis-public-soft: rgba(74, 222, 128, 0.14);`,
    `      --api-vis-protected: #fbbf24;`,
    `      --api-vis-protected-soft: rgba(251, 191, 36, 0.14);`,
    `      --api-vis-private: #f87171;`,
    `      --api-vis-private-soft: rgba(248, 113, 113, 0.14);`,
    `      --api-vis-static: #60a5fa;`,
    `      --api-vis-static-soft: rgba(96, 165, 250, 0.14);`,
    `      --api-vis-inherited: #a1a1aa;`,
    `      --api-vis-inherited-soft: rgba(161, 161, 170, 0.14);`,
    `      --api-vis-override: #c084fc;`,
    `      --api-vis-override-soft: rgba(192, 132, 252, 0.14);`,
    `      --api-vis-deprecated: #71717a;`,
    `      --api-vis-deprecated-soft: rgba(113, 113, 122, 0.16);`,
    `    }`,
    `    body {`,
    `      margin: 0;`,
    `      font-family: var(--ville-font-sans, system-ui, -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", "Inter", sans-serif);`,
    `      background-color: var(--api-bg);`,
    `      color: var(--api-text);`,
    `    }`,
    `    .ville-apiviewer-shell {`,
    `      display: grid;`,
    `      grid-template-rows: 3.5rem calc(100dvh - 3.5rem);`,
    `      grid-template-columns: minmax(0, 1fr);`,
    `      grid-template-areas: "header" "main";`,
    `      height: 100dvh;`,
    `      overflow: hidden;`,
    `      background-color: var(--api-bg);`,
    `    }`,
    `    /* Full-bleed seamless header (removes nested toolbar border-radius & shadow artifacts) */`,
    `    .ville-apiviewer-shell > header,`,
    `    .ville-apiviewer-shell > .ville-appshell-header {`,
    `      grid-area: header;`,
    `      position: relative;`,
    `      height: 3.5rem;`,
    `      min-height: 3.5rem;`,
    `      padding: 0;`,
    `      margin: 0;`,
    `      border-radius: 0 !important;`,
    `      border-top: none;`,
    `      border-left: none;`,
    `      border-right: none;`,
    `      border-bottom: 1px solid var(--api-border);`,
    `      background-color: var(--api-surface);`,
    `      box-shadow: none;`,
    `      display: flex;`,
    `      align-items: center;`,
    `      overflow: hidden;`,
    `    }`,
    `    html[data-ville-theme="ville"] .ville-apiviewer-toolbar.ville-toolbar {`,
    `      width: 100%;`,
    `      height: 100%;`,
    `      display: flex;`,
    `      align-items: center;`,
    `      justify-content: space-between;`,
    `      padding: 0 1.25rem;`,
    `      margin: 0;`,
    `      background-color: transparent !important;`,
    `      border: none !important;`,
    `      border-radius: 0 !important;`,
    `      box-shadow: none !important;`,
    `    }`,
    `    /* Draggable SplitPane (Left Package Tree + Right Class Viewer) */`,
    `    .ville-apiviewer-splitpane {`,
    `      width: 100%;`,
    `      height: 100%;`,
    `      min-height: 0;`,
    `      overflow: hidden;`,
    `    }`,
    `    .ville-apiviewer-splitpane > .ville-splitpane-splitter {`,
    `      width: 6px;`,
    `      flex: 0 0 6px;`,
    `      background-color: transparent;`,
    `      border-left: 1px solid var(--api-border);`,
    `      cursor: col-resize;`,
    `      position: relative;`,
    `      z-index: 5;`,
    `      transition: background-color 140ms ease, border-color 140ms ease;`,
    `    }`,
    `    .ville-apiviewer-splitpane > .ville-splitpane-splitter:hover,`,
    `    .ville-apiviewer-splitpane > .ville-splitpane-splitter:active {`,
    `      background-color: var(--api-accent-soft);`,
    `      border-left-color: var(--api-accent);`,
    `    }`,
    `    .ville-apiviewer-nav-pane {`,
    `      height: 100%;`,
    `      min-height: 0;`,
    `      background-color: var(--api-bg);`,
    `      overflow-y: auto;`,
    `      overflow-x: hidden;`,
    `      overscroll-behavior: contain;`,
    `    }`,
    `    .ville-apiviewer-main-pane {`,
    `      height: 100%;`,
    `      min-height: 0;`,
    `      background-color: var(--api-bg);`,
    `      overflow-y: auto;`,
    `      overflow-x: hidden;`,
    `      scrollbar-gutter: stable;`,
    `      overscroll-behavior: contain;`,
    `    }`,
    `    .ville-apiviewer-sidebar {`,
    `      padding: 0.85rem 0.75rem 1.5rem;`,
    `      min-height: 100%;`,
    `      box-sizing: border-box;`,
    `      gap: 0.5rem !important;`,
    `    }`,
    `    .ville-apiviewer-section-header {`,
    `      padding: 0.15rem 0.25rem 0.05rem 0.45rem;`,
    `      min-height: 1.75rem;`,
    `    }`,
    `    .ville-apiviewer-section-label {`,
    `      font-size: 0.73rem !important;`,
    `      font-weight: 600;`,
    `      text-transform: uppercase;`,
    `      letter-spacing: 0.04em;`,
    `      color: var(--api-text-muted) !important;`,
    `      padding: 0;`,
    `      margin: 0;`,
    `    }`,
    `    .ville-apiviewer-tree-actions {`,
    `      flex-shrink: 0;`,
    `      gap: 0.2rem !important;`,
    `    }`,
    `    .ville-apiviewer-tree-action-btn {`,
    `      width: 1.6rem !important;`,
    `      height: 1.6rem !important;`,
    `      min-width: 1.6rem !important;`,
    `      min-height: 1.6rem !important;`,
    `      padding: 0 !important;`,
    `      display: inline-flex !important;`,
    `      align-items: center !important;`,
    `      justify-content: center !important;`,
    `      border-radius: 0.4rem !important;`,
    `      color: var(--api-text-muted) !important;`,
    `      background: transparent !important;`,
    `      border: 1px solid transparent !important;`,
    `      cursor: pointer;`,
    `      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;`,
    `    }`,
    `    .ville-apiviewer-tree-action-btn:hover {`,
    `      background-color: var(--api-accent-soft) !important;`,
    `      color: var(--api-accent) !important;`,
    `      border-color: color-mix(in oklab, var(--api-accent) 30%, transparent) !important;`,
    `    }`,
    `    html[data-ville-theme="ville"] ul.ville-tree.ville-apiviewer-nav-tree {`,
    `      background-color: transparent !important;`,
    `      border: none !important;`,
    `      border-radius: 0 !important;`,
    `      box-shadow: none !important;`,
    `      list-style: none;`,
    `      margin: 0;`,
    `      padding: 0 !important;`,
    `      outline: none;`,
    `    }`,
    `    .ville-apiviewer-nav-tree ul.ville-tree-subtree {`,
    `      list-style: none;`,
    `      margin: 0.1rem 0 0.2rem 0.9rem !important;`,
    `      padding: 0 0 0 0.65rem !important;`,
    `      border-left: 1px solid var(--api-border) !important;`,
    `    }`,
    `    .ville-apiviewer-nav-tree li.ville-tree-node {`,
    `      margin: 0.1rem 0;`,
    `      padding: 0;`,
    `    }`,
    `    .ville-apiviewer-nav-tree .ville-tree-label {`,
    `      display: flex;`,
    `      align-items: center;`,
    `      gap: 0.55rem;`,
    `      padding: 0.42rem 0.65rem !important;`,
    `      border-radius: 0.45rem !important;`,
    `      font-size: 0.85rem;`,
    `      font-weight: 500;`,
    `      color: var(--api-text-muted);`,
    `      cursor: pointer;`,
    `      user-select: none;`,
    `      box-shadow: none !important;`,
    `      transition: background-color 120ms ease, color 120ms ease;`,
    `    }`,
    `    .ville-apiviewer-nav-tree .ville-tree-label:hover {`,
    `      background-color: color-mix(in oklab, var(--api-text) 6%, transparent) !important;`,
    `      color: var(--api-text) !important;`,
    `    }`,
    `    html[data-ville-theme="ville"] .ville-apiviewer-nav-tree .ville-tree-label[data-selected="true"] {`,
    `      background-color: var(--api-accent-soft) !important;`,
    `      color: var(--api-accent) !important;`,
    `      font-weight: 600;`,
    `      box-shadow: none !important;`,
    `    }`,
    `    .ville-apiviewer-nav-tree .ville-tree-icon {`,
    `      order: 1;`,
    `      opacity: 0.8;`,
    `      flex-shrink: 0;`,
    `    }`,
    `    .ville-apiviewer-nav-tree .ville-tree-text {`,
    `      order: 2;`,
    `      flex: 1 1 auto;`,
    `      min-width: 0;`,
    `      white-space: nowrap;`,
    `      overflow: hidden;`,
    `      text-overflow: ellipsis;`,
    `    }`,
    `    .ville-apiviewer-nav-tree .ville-tree-chevron {`,
    `      order: 3;`,
    `      margin-left: auto;`,
    `      width: 1rem;`,
    `      height: 1rem;`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      justify-content: center;`,
    `      opacity: 0.65;`,
    `      flex-shrink: 0;`,
    `    }`,
    `    .ville-apiviewer-nav-tree .ville-tree-chevron:empty {`,
    `      display: none;`,
    `    }`,
    `    /* Main Documentation Content Area (hosts full-bleed SplitPane) */`,
    `    .ville-apiviewer-shell > main,`,
    `    .ville-apiviewer-shell > .ville-appshell-main {`,
    `      grid-area: main;`,
    `      height: 100%;`,
    `      min-width: 0;`,
    `      overflow: hidden;`,
    `      padding: 0 !important;`,
    `      background-color: var(--api-bg);`,
    `    }`,
    `    .ville-apiviewer-main {`,
    `      padding: 1.5rem 2rem 3rem;`,
    `      max-width: 1180px;`,
    `      margin: 0 auto;`,
    `      box-sizing: border-box;`,
    `    }`,
    `    .ville-apiviewer-card {`,
    `      padding: 1.35rem 1.5rem;`,
    `      background-color: var(--api-surface);`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.75rem;`,
    `      color: var(--api-text);`,
    `      width: 100%;`,
    `      min-width: 0;`,
    `      max-width: 100%;`,
    `      box-sizing: border-box;`,
    `      overflow: hidden;`,
    `    }`,
    `    .ville-apiviewer-table-wrap {`,
    `      width: 100%;`,
    `      max-width: 100%;`,
    `      overflow-x: auto;`,
    `      -webkit-overflow-scrolling: touch;`,
    `      margin-top: 0.5rem;`,
    `    }`,
    `    .ville-apiviewer-pkg-line {`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.8rem !important;`,
    `      color: var(--api-text-muted) !important;`,
    `      margin-bottom: 0.25rem;`,
    `    }`,
    `    .ville-apiviewer-class-link {`,
    `      color: var(--api-accent) !important;`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.84rem;`,
    `      font-weight: 600;`,
    `      text-decoration: none;`,
    `    }`,
    `    .ville-apiviewer-class-link:hover {`,
    `      text-decoration: underline;`,
    `    }`,
    `    .ville-apiviewer-code-block {`,
    `      background-color: #111114;`,
    `      color: #e4e4e7;`,
    `      border: 1px solid var(--api-border);`,
    `      padding: 0.9rem 1rem;`,
    `      border-radius: 0.55rem;`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.82rem;`,
    `      overflow-x: auto;`,
    `      margin: 0;`,
    `    }`,
    `    .ville-apiviewer-sig-bar {`,
    `      display: block;`,
    `      padding: 0.55rem 0.8rem;`,
    `      background-color: var(--api-surface-subtle);`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.5rem;`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.86rem;`,
    `      font-weight: 600;`,
    `      color: var(--api-text);`,
    `      margin: 0.5rem 0;`,
    `    }`,
    `    /* Semantic Type & Visibility Pill Badges */`,
    `    .ville-apiviewer-type-badge,`,
    `    .ville-apiviewer-vis-badge {`,
    `      font-weight: 600 !important;`,
    `      border: 1px solid transparent !important;`,
    `    }`,
    `    .ville-apiviewer-type-badge--class { color: var(--api-type-class) !important; background-color: var(--api-type-class-soft) !important; border-color: color-mix(in oklab, var(--api-type-class) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--abstract { color: var(--api-type-abstract) !important; background-color: var(--api-type-abstract-soft) !important; border-color: color-mix(in oklab, var(--api-type-abstract) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--static { color: var(--api-type-static) !important; background-color: var(--api-type-static-soft) !important; border-color: color-mix(in oklab, var(--api-type-static) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--singleton { color: var(--api-type-singleton) !important; background-color: var(--api-type-singleton-soft) !important; border-color: color-mix(in oklab, var(--api-type-singleton) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--mixin { color: var(--api-type-mixin) !important; background-color: var(--api-type-mixin-soft) !important; border-color: color-mix(in oklab, var(--api-type-mixin) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--interface { color: var(--api-type-interface) !important; background-color: var(--api-type-interface-soft) !important; border-color: color-mix(in oklab, var(--api-type-interface) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--theme { color: var(--api-type-theme) !important; background-color: var(--api-type-theme-soft) !important; border-color: color-mix(in oklab, var(--api-type-theme) 28%, transparent) !important; }`,
    `    .ville-apiviewer-type-badge--kernel { color: var(--api-type-kernel) !important; background-color: var(--api-type-kernel-soft) !important; border-color: color-mix(in oklab, var(--api-type-kernel) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-public { color: var(--api-vis-public) !important; background-color: var(--api-vis-public-soft) !important; border-color: color-mix(in oklab, var(--api-vis-public) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-protected { color: var(--api-vis-protected) !important; background-color: var(--api-vis-protected-soft) !important; border-color: color-mix(in oklab, var(--api-vis-protected) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-private { color: var(--api-vis-private) !important; background-color: var(--api-vis-private-soft) !important; border-color: color-mix(in oklab, var(--api-vis-private) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-static { color: var(--api-vis-static) !important; background-color: var(--api-vis-static-soft) !important; border-color: color-mix(in oklab, var(--api-vis-static) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-inherited { color: var(--api-vis-inherited) !important; background-color: var(--api-vis-inherited-soft) !important; border-color: color-mix(in oklab, var(--api-vis-inherited) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-override { color: var(--api-vis-override) !important; background-color: var(--api-vis-override-soft) !important; border-color: color-mix(in oklab, var(--api-vis-override) 28%, transparent) !important; }`,
    `    .ville-apiviewer-badge-deprecated { color: var(--api-vis-deprecated) !important; background-color: var(--api-vis-deprecated-soft) !important; border-color: color-mix(in oklab, var(--api-vis-deprecated) 28%, transparent) !important; text-decoration: line-through; }`,
    `    .ville-apiviewer-method-card {`,
    `      padding: 0.8rem 1rem;`,
    `      border: 1px solid var(--api-border);`,
    `      border-left: 3px solid var(--api-vis-public);`,
    `      border-radius: 0.55rem;`,
    `      background-color: var(--api-surface);`,
    `    }`,
    `    .ville-apiviewer-method-card--protected {`,
    `      border-left-color: var(--api-vis-protected);`,
    `    }`,
    `    .ville-apiviewer-method-card--private {`,
    `      border-left-color: var(--api-vis-private);`,
    `    }`,
    `    .ville-apiviewer-method-inherited {`,
    `      background-color: var(--api-surface-subtle);`,
    `    }`,
    `    .ville-apiviewer-method-deprecated {`,
    `      opacity: 0.72;`,
    `    }`,
    `    .ville-apiviewer-method-deprecated .ville-apiviewer-method-sig {`,
    `      text-decoration: line-through;`,
    `      color: var(--api-vis-deprecated);`,
    `    }`,
    `    .ville-apiviewer-method-sig {`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.86rem;`,
    `      font-weight: 700;`,
    `      color: var(--api-text);`,
    `    }`,
    `    .ville-apiviewer-method-desc {`,
    `      font-size: 0.84rem !important;`,
    `      margin: 0.35rem 0 0 0 !important;`,
    `      color: var(--api-text-muted) !important;`,
    `    }`,
    `    /* Readable JSDoc Markdown Prose (fills card width cleanly) */`,
    `    .ville-apiviewer-prose {`,
    `      width: 100%;`,
    `      max-width: 100%;`,
    `      font-size: 0.91rem;`,
    `      line-height: 1.65;`,
    `      color: var(--api-text-muted);`,
    `      margin-top: 0.75rem;`,
    `    }`,
    `    .ville-apiviewer-prose--compact {`,
    `      font-size: 0.85rem;`,
    `      line-height: 1.55;`,
    `      margin-top: 0.45rem;`,
    `    }`,
    `    .ville-apiviewer-prose p {`,
    `      margin: 0.55rem 0;`,
    `    }`,
    `    .ville-apiviewer-prose p:first-child {`,
    `      margin-top: 0;`,
    `    }`,
    `    .ville-apiviewer-prose p:last-child {`,
    `      margin-bottom: 0;`,
    `    }`,
    `    .ville-apiviewer-prose strong {`,
    `      color: var(--api-text);`,
    `      font-weight: 600;`,
    `    }`,
    `    .ville-apiviewer-prose ul,`,
    `    .ville-apiviewer-prose ol {`,
    `      margin: 0.5rem 0 0.65rem 0;`,
    `      padding-left: 1.4rem;`,
    `    }`,
    `    .ville-apiviewer-prose li {`,
    `      margin: 0.32rem 0;`,
    `    }`,
    `    .ville-apiviewer-inline-code {`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.83em;`,
    `      padding: 0.1rem 0.38rem;`,
    `      border-radius: 0.3rem;`,
    `      background-color: var(--api-surface-subtle);`,
    `      border: 1px solid var(--api-border);`,
    `      color: var(--api-text);`,
    `      word-break: break-word;`,
    `    }`,
    `    table {`,
    `      width: 100%;`,
    `      border-collapse: collapse;`,
    `      font-size: 0.84rem;`,
    `      margin-top: 0;`,
    `      color: var(--api-text);`,
    `      table-layout: auto;`,
    `    }`,
    `    th, td {`,
    `      text-align: left;`,
    `      padding: 0.55rem 0.75rem;`,
    `      border-bottom: 1px solid var(--api-border);`,
    `      vertical-align: top;`,
    `      white-space: normal !important;`,
    `      word-break: break-word;`,
    `      overflow-wrap: anywhere;`,
    `    }`,
    `    th {`,
    `      font-weight: 600;`,
    `      background-color: var(--api-accent-soft);`,
    `      color: var(--api-text);`,
    `    }`,
    `    /* API Viewer Key & Legend Modal */`,
    `    dialog.ville-apiviewer-legend-modal {`,
    `      background-color: var(--api-surface);`,
    `      color: var(--api-text);`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.85rem;`,
    `      padding: 1.25rem 1.5rem 1.5rem;`,
    `      max-width: 760px;`,
    `      width: min(92vw, 760px);`,
    `      max-height: 85dvh;`,
    `      overflow-y: auto;`,
    `      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);`,
    `    }`,
    `    dialog.ville-apiviewer-legend-modal::backdrop {`,
    `      background-color: rgba(0, 0, 0, 0.45);`,
    `      backdrop-filter: blur(2px);`,
    `    }`,
    `    .ville-apiviewer-legend-body {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 1.25rem;`,
    `      margin-top: 0.5rem;`,
    `    }`,
    `    .ville-apiviewer-legend-heading {`,
    `      margin: 0 0 0.65rem 0;`,
    `      font-size: 0.78rem;`,
    `      font-weight: 700;`,
    `      text-transform: uppercase;`,
    `      letter-spacing: 0.05em;`,
    `      color: var(--api-text-muted);`,
    `    }`,
    `    .ville-apiviewer-legend-grid {`,
    `      display: grid;`,
    `      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));`,
    `      gap: 0.6rem;`,
    `    }`,
    `    .ville-apiviewer-legend-item {`,
    `      padding: 0.65rem 0.8rem;`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.55rem;`,
    `      background-color: var(--api-bg);`,
    `    }`,
    `    .ville-apiviewer-legend-head {`,
    `      display: flex;`,
    `      align-items: center;`,
    `      gap: 0.5rem;`,
    `      margin-bottom: 0.3rem;`,
    `    }`,
    `    .ville-apiviewer-legend-icon {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      justify-content: center;`,
    `      flex-shrink: 0;`,
    `    }`,
    `    .ville-apiviewer-legend-pill {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      font-size: 0.75rem;`,
    `      line-height: 1.2;`,
    `      padding: 0.16rem 0.5rem;`,
    `      border-radius: 999px;`,
    `    }`,
    `    .ville-apiviewer-legend-desc {`,
    `      margin: 0;`,
    `      font-size: 0.82rem;`,
    `      line-height: 1.45;`,
    `      color: var(--api-text-muted);`,
    `    }`,
    `    /* Welcome Page Left Nav Section (between Filter and API Packages) */`,
    `    .ville-apiviewer-welcome-nav {`,
    `      padding: 0.25rem 0 0.55rem 0;`,
    `      margin-bottom: 0.1rem;`,
    `      border-bottom: 1px solid var(--api-border);`,
    `    }`,
    `    .ville-apiviewer-welcome-nav-item {`,
    `      width: 100%;`,
    `      display: flex;`,
    `      align-items: center;`,
    `      gap: 0.55rem;`,
    `      padding: 0.48rem 0.65rem;`,
    `      border: 1px solid transparent;`,
    `      border-radius: 0.45rem;`,
    `      background: transparent;`,
    `      color: var(--api-text-muted);`,
    `      font-family: inherit;`,
    `      font-size: 0.86rem;`,
    `      font-weight: 500;`,
    `      text-align: left;`,
    `      cursor: pointer;`,
    `      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;`,
    `    }`,
    `    .ville-apiviewer-welcome-nav-item:hover {`,
    `      background-color: color-mix(in oklab, var(--api-text) 6%, transparent);`,
    `      color: var(--api-text);`,
    `    }`,
    `    .ville-apiviewer-welcome-nav-item[data-selected="true"] {`,
    `      background-color: var(--api-accent-soft);`,
    `      color: var(--api-accent);`,
    `      font-weight: 600;`,
    `      border-color: color-mix(in oklab, var(--api-accent) 26%, transparent);`,
    `    }`,
    `    .ville-apiviewer-welcome-nav-icon {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      justify-content: center;`,
    `      flex-shrink: 0;`,
    `    }`,
    `    .ville-apiviewer-welcome-nav-text {`,
    `      flex: 1 1 auto;`,
    `      min-width: 0;`,
    `      white-space: nowrap;`,
    `      overflow: hidden;`,
    `      text-overflow: ellipsis;`,
    `    }`,
    `    /* Welcome Page Hero, MindMap Mini-Bento Grid & Features */`,
    `    .ville-apiviewer-welcome-hero {`,
    `      border-top: 3px solid var(--api-accent);`,
    `    }`,
    `    .ville-apiviewer-welcome-note {`,
    `      margin-top: 0.85rem;`,
    `      font-size: 0.94rem;`,
    `    }`,
    `    .ville-apiviewer-welcome-sig {`,
    `      font-weight: 600;`,
    `      color: var(--api-text);`,
    `      margin-top: 0.65rem !important;`,
    `    }`,
    `    .ville-apiviewer-welcome-bento-wrap {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 0.65rem;`,
    `    }`,
    `    .ville-apiviewer-welcome-subhead {`,
    `      margin: 0.15rem 0 0 0 !important;`,
    `      font-size: 0.82rem !important;`,
    `      font-weight: 700 !important;`,
    `      text-transform: uppercase;`,
    `      letter-spacing: 0.05em;`,
    `      color: var(--api-text-muted) !important;`,
    `    }`,
    `    .ville-apiviewer-bento-grid {`,
    `      display: grid;`,
    `      grid-template-columns: repeat(3, minmax(0, 1fr));`,
    `      gap: 0.85rem;`,
    `    }`,
    `    @media (max-width: 980px) {`,
    `      .ville-apiviewer-bento-grid {`,
    `        grid-template-columns: repeat(2, minmax(0, 1fr));`,
    `      }`,
    `    }`,
    `    @media (max-width: 640px) {`,
    `      .ville-apiviewer-bento-grid {`,
    `        grid-template-columns: minmax(0, 1fr);`,
    `      }`,
    `    }`,
    `    .ville-apiviewer-bento-tile {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      align-items: flex-start;`,
    `      gap: 0.42rem;`,
    `      padding: 1.05rem 1.15rem;`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.85rem;`,
    `      background-color: var(--api-surface);`,
    `      color: var(--api-text);`,
    `      font-family: inherit;`,
    `      text-align: left;`,
    `      cursor: pointer;`,
    `      transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;`,
    `    }`,
    `    .ville-apiviewer-bento-tile:hover {`,
    `      transform: translateY(-2px);`,
    `      border-color: var(--api-accent);`,
    `      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.08);`,
    `    }`,
    `    .ville-apiviewer-bento-tile--featured {`,
    `      background: linear-gradient(145deg, #121512 0%, #172718 100%);`,
    `      border-color: color-mix(in oklab, var(--api-accent) 55%, #1f2937);`,
    `      color: #f4f4f5;`,
    `    }`,
    `    .ville-apiviewer-bento-tile--featured .ville-apiviewer-bento-desc {`,
    `      color: #d4d4d8;`,
    `    }`,
    `    .ville-apiviewer-bento-tile--featured .ville-apiviewer-bento-tag {`,
    `      background-color: rgba(72, 205, 74, 0.22);`,
    `      color: #6ee770;`,
    `    }`,
    `    .ville-apiviewer-bento-tile--featured .ville-apiviewer-bento-link {`,
    `      color: #6ee770;`,
    `    }`,
    `    .ville-apiviewer-bento-tag {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      padding: 0.14rem 0.5rem;`,
    `      border-radius: 999px;`,
    `      background-color: var(--api-accent-soft);`,
    `      color: var(--api-accent);`,
    `      font-size: 0.68rem;`,
    `      font-weight: 700;`,
    `      letter-spacing: 0.05em;`,
    `      text-transform: uppercase;`,
    `    }`,
    `    .ville-apiviewer-bento-title {`,
    `      font-size: 0.95rem;`,
    `      font-weight: 700;`,
    `      line-height: 1.3;`,
    `    }`,
    `    .ville-apiviewer-bento-desc {`,
    `      font-size: 0.82rem;`,
    `      line-height: 1.5;`,
    `      color: var(--api-text-muted);`,
    `      flex: 1 1 auto;`,
    `    }`,
    `    .ville-apiviewer-bento-link {`,
    `      margin-top: 0.25rem;`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.76rem;`,
    `      font-weight: 600;`,
    `      color: var(--api-accent);`,
    `    }`,
    `    .ville-apiviewer-welcome-feature-list {`,
    `      margin-top: 0.65rem;`,
    `    }`,
    `    .ville-apiviewer-welcome-feature-list ul {`,
    `      margin: 0;`,
    `      padding-left: 1.25rem;`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 0.5rem;`,
    `    }`,
    `    .ville-apiviewer-welcome-feature-list li {`,
    `      font-size: 0.88rem;`,
    `      line-height: 1.55;`,
    `      color: var(--api-text-muted);`,
    `    }`,
    `    .ville-apiviewer-welcome-feature-list strong {`,
    `      color: var(--api-text);`,
    `    }`,
    `    .ville-apiviewer-welcome-feature-list code {`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.82em;`,
    `      padding: 0.08rem 0.34rem;`,
    `      border-radius: 0.3rem;`,
    `      background-color: var(--api-surface-subtle);`,
    `      border: 1px solid var(--api-border);`,
    `      color: var(--api-text);`,
    `    }`,
    `    .ville-apiviewer-welcome-actions {`,
    `      display: flex;`,
    `      flex-wrap: wrap;`,
    `      align-items: center;`,
    `      gap: 0.6rem;`,
    `      margin-top: 0.9rem;`,
    `    }`,
    `    .ville-apiviewer-welcome-cta {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      gap: 0.45rem;`,
    `      padding: 0.48rem 0.9rem;`,
    `      border-radius: 999px;`,
    `      border: 1px solid color-mix(in oklab, var(--api-accent) 36%, transparent);`,
    `      background-color: var(--api-accent-soft);`,
    `      color: var(--api-accent);`,
    `      font-family: inherit;`,
    `      font-size: 0.84rem;`,
    `      font-weight: 600;`,
    `      text-decoration: none;`,
    `      cursor: pointer;`,
    `      transition: background-color 130ms ease, border-color 130ms ease, transform 130ms ease;`,
    `    }`,
    `    .ville-apiviewer-welcome-cta:hover {`,
    `      background-color: color-mix(in oklab, var(--api-accent) 22%, transparent);`,
    `      border-color: var(--api-accent);`,
    `      transform: translateY(-1px);`,
    `    }`,
    `    /* ville.ui Components Gallery (shown when the "ui" folder is selected) */`,
    `    .ville-apiviewer-ui-hero {`,
    `      border-top: 3px solid var(--api-accent);`,
    `    }`,
    `    .ville-apiviewer-ui-controls {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 0.75rem;`,
    `      margin-top: 1rem;`,
    `      padding-top: 0.95rem;`,
    `      border-top: 1px solid var(--api-border);`,
    `    }`,
    `    .ville-apiviewer-ui-filter-row {`,
    `      display: flex;`,
    `      flex-wrap: wrap;`,
    `      align-items: center;`,
    `      justify-content: space-between;`,
    `      gap: 0.65rem;`,
    `    }`,
    `    .ville-apiviewer-ui-filter-input {`,
    `      flex: 1 1 260px;`,
    `      max-inline-size: 380px;`,
    `      min-inline-size: 0;`,
    `    }`,
    `    .ville-apiviewer-ui-filter-status {`,
    `      font-size: 0.8rem;`,
    `      font-weight: 500;`,
    `      color: var(--api-text-muted);`,
    `    }`,
    `    .ville-apiviewer-cat-bar {`,
    `      display: flex;`,
    `      flex-wrap: wrap;`,
    `      flex-wrap: balance;`,
    `      gap: 0.42rem;`,
    `    }`,
    `    .ville-apiviewer-cat-pill {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      gap: 0.36rem;`,
    `      padding: 0.34rem 0.72rem;`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 999px;`,
    `      background-color: var(--api-bg);`,
    `      color: var(--api-text-muted);`,
    `      font-family: inherit;`,
    `      font-size: 0.78rem;`,
    `      font-weight: 600;`,
    `      line-height: 1.25;`,
    `      cursor: pointer;`,
    `      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;`,
    `    }`,
    `    .ville-apiviewer-cat-pill:hover {`,
    `      border-color: color-mix(in oklab, var(--api-accent) 45%, var(--api-border));`,
    `      color: var(--api-text);`,
    `    }`,
    `    .ville-apiviewer-cat-pill[aria-pressed="true"] {`,
    `      background-color: var(--api-accent-soft);`,
    `      border-color: color-mix(in oklab, var(--api-accent) 45%, transparent);`,
    `      color: var(--api-accent);`,
    `    }`,
    `    .ville-apiviewer-cat-count {`,
    `      font-size: 0.71rem;`,
    `      font-weight: 600;`,
    `      opacity: 0.78;`,
    `    }`,
    `    .ville-apiviewer-ui-catalog {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 1.45rem;`,
    `      min-inline-size: 0;`,
    `    }`,
    `    .ville-apiviewer-ui-section {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 0.7rem;`,
    `      min-inline-size: 0;`,
    `    }`,
    `    .ville-apiviewer-ui-section-head {`,
    `      display: flex;`,
    `      align-items: center;`,
    `      gap: 0.55rem;`,
    `      padding-block-end: 0.3rem;`,
    `      border-bottom: 1px solid var(--api-border);`,
    `    }`,
    `    .ville-apiviewer-ui-section-title {`,
    `      margin: 0;`,
    `      font-size: 0.82rem;`,
    `      font-weight: 700;`,
    `      text-transform: uppercase;`,
    `      letter-spacing: 0.05em;`,
    `      color: var(--api-text-muted);`,
    `    }`,
    `    .ville-apiviewer-ui-section-count {`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      padding: 0.1rem 0.48rem;`,
    `      border-radius: 999px;`,
    `      background-color: var(--api-surface-subtle);`,
    `      border: 1px solid var(--api-border);`,
    `      color: var(--api-text-muted);`,
    `      font-size: 0.72rem;`,
    `      font-weight: 600;`,
    `    }`,
    `    .ville-apiviewer-comp-grid {`,
    `      display: grid;`,
    `      grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));`,
    `      gap: 0.8rem;`,
    `      inline-size: 100%;`,
    `    }`,
    `    .ville-apiviewer-comp-link {`,
    `      display: block;`,
    `      text-decoration: none;`,
    `      color: inherit;`,
    `      border-radius: 0.75rem;`,
    `      outline-offset: 2px;`,
    `      min-inline-size: 0;`,
    `    }`,
    `    .ville-apiviewer-comp-link:focus-visible {`,
    `      outline: 2px solid var(--api-accent);`,
    `    }`,
    `    .ville-apiviewer-comp-card {`,
    `      display: flex;`,
    `      flex-direction: column;`,
    `      gap: 0.52rem;`,
    `      block-size: 100%;`,
    `      box-sizing: border-box;`,
    `      padding: 0.95rem 1rem;`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.75rem;`,
    `      background-color: var(--api-surface);`,
    `      transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;`,
    `    }`,
    `    .ville-apiviewer-comp-link:hover .ville-apiviewer-comp-card,`,
    `    .ville-apiviewer-comp-link:focus-visible .ville-apiviewer-comp-card {`,
    `      transform: translateY(-2px);`,
    `      border-color: var(--api-accent);`,
    `      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);`,
    `    }`,
    `    html.dark .ville-apiviewer-comp-link:hover .ville-apiviewer-comp-card,`,
    `    html[data-mantine-color-scheme="dark"] .ville-apiviewer-comp-link:hover .ville-apiviewer-comp-card {`,
    `      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.34);`,
    `    }`,
    `    .ville-apiviewer-comp-head {`,
    `      display: flex;`,
    `      align-items: center;`,
    `      gap: 0.65rem;`,
    `      min-inline-size: 0;`,
    `    }`,
    `    .ville-apiviewer-comp-icon {`,
    `      inline-size: 2.2rem;`,
    `      block-size: 2.2rem;`,
    `      flex: 0 0 2.2rem;`,
    `      display: inline-flex;`,
    `      align-items: center;`,
    `      justify-content: center;`,
    `      border-radius: 0.55rem;`,
    `      background-color: var(--api-accent-soft);`,
    `      border: 1px solid color-mix(in oklab, var(--api-accent) 22%, transparent);`,
    `      color: var(--api-accent);`,
    `      transition: background-color 140ms ease, border-color 140ms ease;`,
    `    }`,
    `    .ville-apiviewer-comp-icon svg {`,
    `      display: block;`,
    `      inline-size: 1.2rem;`,
    `      block-size: 1.2rem;`,
    `    }`,
    `    .ville-apiviewer-comp-link:hover .ville-apiviewer-comp-icon {`,
    `      background-color: color-mix(in oklab, var(--api-accent) 22%, transparent);`,
    `      border-color: color-mix(in oklab, var(--api-accent) 44%, transparent);`,
    `    }`,
    `    .ville-apiviewer-comp-name {`,
    `      margin: 0;`,
    `      font-size: 0.94rem;`,
    `      font-weight: 700;`,
    `      line-height: 1.25;`,
    `      color: var(--api-text);`,
    `      min-inline-size: 0;`,
    `      overflow-wrap: break-word;`,
    `    }`,
    `    .ville-apiviewer-comp-desc {`,
    `      margin: 0;`,
    `      font-size: 0.81rem;`,
    `      line-height: 1.48;`,
    `      color: var(--api-text-muted);`,
    `      display: -webkit-box;`,
    `      -webkit-line-clamp: 2;`,
    `      -webkit-box-orient: vertical;`,
    `      line-clamp: 2;`,
    `      overflow: clip;`,
    `    }`,
    `    .ville-apiviewer-ui-empty {`,
    `      padding: 2rem 1.25rem;`,
    `      border: 1px dashed var(--api-border);`,
    `      border-radius: 0.75rem;`,
    `      background-color: var(--api-surface);`,
    `      text-align: center;`,
    `      color: var(--api-text-muted);`,
    `      font-size: 0.88rem;`,
    `    }`,
    `    .ville-apiviewer-ui-footer-note {`,
    `      padding: 0.9rem 1.1rem;`,
    `      border: 1px solid var(--api-border);`,
    `      border-radius: 0.65rem;`,
    `      background-color: var(--api-surface-subtle);`,
    `      color: var(--api-text-muted);`,
    `      font-size: 0.82rem;`,
    `      line-height: 1.5;`,
    `    }`,
    `    .ville-apiviewer-ui-footer-note code {`,
    `      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;`,
    `      font-size: 0.85em;`,
    `      padding: 0.08rem 0.34rem;`,
    `      border-radius: 0.3rem;`,
    `      background-color: var(--api-surface);`,
    `      border: 1px solid var(--api-border);`,
    `      color: var(--api-text);`,
    `    }`,
    `  </style>`,
    `</head>`,
    `<body>`,
    `  <div id="ville-apiviewer-root"></div>`,
    `  <script type="module" src="./apiviewer.bundle.js"></script>`,
    `</body>`,
    `</html>`,
    ``
  ].join("\n");

  fs.writeFileSync(path.join(DIST_DIR, "index.html"), indexHtml, "utf8");
  fs.writeFileSync(path.join(DIST_DIR, ".nojekyll"), "", "utf8");

  console.log(
    `✅ [Ville UI API Viewer — Vite ESM] Indexed ${indexPayload.totalClasses} Path B classes/mixins/interfaces/themes -> dist/apidata/api-index.json`
  );
  console.log(
    `✅ [Ville UI API Viewer — Vite ESM] Emitted tree-shaken apiviewer.bundle.js (${bundleRawKb} KB raw / ${bundleGzKb} KB gzip), assets/villeui.css & index.html in ${DIST_DIR}`
  );

  return indexPayload;
}

if (require.main === module) {
  buildApiViewer()
    .then(() => {
      runModernWebGuidanceCheck(ROOT, { label: "@villesoftware/villeui-apiviewer" });
    })
    .catch((err) => {
      console.error("❌ build-apiviewer failed:", err);
      process.exit(1);
    });
}

module.exports = { buildApiViewer };
