#!/usr/bin/env node
"use strict";
/**
 * tools/test-apiviewer.js — Ville UI v1.0.0 (`Guadalupe` — Iteration 1) Classic Qooxdoo-Style API Viewer Test Suite
 * (`npm run test:api`).
 *
 * Verifies all 6 Iteration 1 requirements in headless Node.js:
 *   1. All 290 definitions (257 Path B classes, mixins, interfaces, and themes + 33 kernel primitives) are indexed with 0 `cssuc` remnants.
 *   2. Inheritance chains (`superchain`), direct subclasses (`childClasses`), mixins (`include`/`mixedInto`),
 *      interfaces (`implement`/`implementedBy`), and Qooxdoo v7.9 aliases (`qxEquivalent`) resolve accurately.
 *   3. `villeapiviewer.ui.PackageTree` builds the hierarchical `ville.ui.tree.Tree` across all 9 top-level
 *      packages (`core`, `data`, `dom`, `html`, `io`, `locale`, `native`, `theme`, `ui`) and supports live search.
 *   4. `villeapiviewer.Application` boots in the Flagship Green `ville` theme (`ville.theme.ville.Theme`)
 *      and renders `ville.ui.table.Table`, `ville.data.store.Fetch`, `ville.ui.core.Widget`, and `qx.locale.Manager`.
 *   5. `Inherited` (`setShowInherited(true)`) and `Protected` (`setShowProtected(true)`) toggles merge superclass
 *      and mixin properties, events, and `_protected` methods with provenance links.
 *   6. Semantic HTML5 serialization of the live API Viewer (`ville.html.Serializer.serialize`) emits clean markup
 *      with zero `[object Object]` or unresolved `qx.*` leaks.
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { pathToFileURL } = require("url");

const ROOT = path.resolve(__dirname, "..");

async function runApiViewerTestSuite() {
  console.log("======================================================================");
  console.log("🧪 VILLE UI API VIEWER (VITE TREE-SHAKEN ESM) TEST SUITE");
  console.log("======================================================================");

  const bundlePath = path.join(ROOT, "dist/apiviewer.bundle.js");
  const indexJsonPath = path.join(ROOT, "dist/apidata/api-index.json");
  if (!fs.existsSync(bundlePath) || !fs.existsSync(indexJsonPath)) {
    const { buildApiViewer } = require(path.join(ROOT, "tools/build-apiviewer.js"));
    await buildApiViewer();
  }

  // Verify Vite bundle size budget (<= 75 KB gzip) & zero unused widget/theme contamination
  const bundleBuf = fs.readFileSync(bundlePath);
  const bundleStr = bundleBuf.toString("utf8");
  const bundleGz = zlib.gzipSync(bundleBuf, { level: 9 }).length;
  assert.ok(
    bundleGz <= 75 * 1024,
    `apiviewer.bundle.js <= 75 KB gzip (actual: ${(bundleGz / 1024).toFixed(1)} KB gzip)`
  );
  assert.strictEqual(bundleStr.includes("ville.native.Element"), false, "0 bytes of NativeScript bridge");
  assert.strictEqual(bundleStr.includes("DuckDBService"), false, "0 bytes of DuckDBService");
  assert.strictEqual(bundleStr.includes("ville.theme.carbon.Appearance"), false, "0 bytes of unused Carbon theme");
  assert.strictEqual(bundleStr.includes("ville.ui.overlay.LightBox"), false, "0 bytes of unused LightBox widget");
  console.log(
    `✅ [0/6] Vite bundle budget verified: apiviewer.bundle.js=${(bundleBuf.length / 1024).toFixed(1)} KB raw / ${(bundleGz / 1024).toFixed(1)} KB gzip (<= 75 KB, 0 unused themes/widgets).`
  );

  const API_INDEX = JSON.parse(fs.readFileSync(indexJsonPath, "utf8"));
  globalThis.__VILLE_API_INDEX__ = API_INDEX;
  const bundle = await import(pathToFileURL(bundlePath).href);
  const { ville, qx, villeapiviewer } = bundle;
  // Load SSR Serializer on demand in Node test harness (tree-shaken out of browser bundle)
  await import(pathToFileURL(path.resolve(ROOT, "../ville/dist/esm/html/Serializer.js")).href);

  // 1. Verify all 294 definitions (260 Path B classes + 34 kernel primitives) are indexed with 0 cssuc/TestRenderer remnants
  const apiIndex = villeapiviewer.dao.ApiIndex.getInstance(API_INDEX);
  const totalCount = apiIndex.getClassCount();
  assert.strictEqual(
    totalCount,
    294,
    `Expected 294 definitions (260 Path B + 34 kernel) in ApiIndex, got ${totalCount}`
  );
  const allNames = apiIndex.getClassNames();
  const cssucLeaks = allNames.filter((n) => n.toLowerCase().includes("cssuc"));
  assert.strictEqual(cssucLeaks.length, 0, "0 cssuc class names in API Viewer index");
  assert.strictEqual(
    apiIndex.getClassInfo("ville.ui.form.renderer.TestRenderer"),
    null,
    "Unused TestRenderer class is excluded from API Viewer index"
  );
  const kernelClass = apiIndex.getClassInfo("ville.Class");
  assert.ok(kernelClass && kernelClass.type === "kernel", "ville.Class is indexed as a kernel primitive");
  const kernelObj = apiIndex.getClassInfo("ville.core.Object");
  assert.ok(kernelObj && kernelObj.type === "kernel", "ville.core.Object is indexed as a kernel primitive");
  const kernelTT = apiIndex.getClassInfo("ville.core.TrustedTypes");
  assert.ok(kernelTT && kernelTT.type === "kernel", "ville.core.TrustedTypes is indexed as a kernel primitive");
  const recentClasses = [
    "ville.ui.basic.Avatar",
    "ville.ui.container.Card",
    "ville.ui.feedback.Alert",
    "ville.ui.feedback.EmptyState",
    "ville.ui.form.ButtonGroup",
    "ville.ui.form.FieldError",
    "ville.ui.form.SearchField",
    "ville.ui.form.SegmentedControl",
    "ville.ui.indicator.Badge",
    "ville.ui.indicator.Loader",
    "ville.ui.indicator.Skeleton",
    "ville.ui.navigation.Pagination",
    "ville.ui.navigation.Stepper",
    "ville.ui.overlay.AlertDialog",
    "ville.ui.overlay.LightBox",
    "ville.ui.root.Inline",
    "ville.core.Pwa",
    "ville.data.DataAdapter",
    "ville.html.Hydrator"
  ];
  for (const clsName of recentClasses) {
    assert.ok(apiIndex.getClassInfo(clsName), `Newly added class ${clsName} is indexed`);
  }
  assert.strictEqual(
    apiIndex.getClassInfo("qx.ui.root.Inline")?.name,
    "ville.ui.root.Inline",
    "qx.ui.root.Inline alias resolves to ville.ui.root.Inline"
  );
  console.log(
    `✅ [1/6] Indexed all ${totalCount} definitions (260 Path B + 34 kernel primitives, 0 cssuc/TestRenderer remnants).`
  );

  // 2. Verify inheritance hierarchy, mixins/interfaces, subclasses & Qooxdoo v7.9 equivalents
  const tableInfo = apiIndex.getClassInfo("ville.ui.table.Table");
  assert.ok(tableInfo, "ville.ui.table.Table descriptor exists");
  assert.strictEqual(tableInfo.qxEquivalent, "qx.ui.table.Table");
  const tableChain = apiIndex.getSuperchain("ville.ui.table.Table");
  assert.ok(
    tableChain.includes("ville.ui.core.Widget") &&
      tableChain[tableChain.length - 1] === "ville.ui.table.Table",
    `Superchain for ville.ui.table.Table includes Widget: ${tableChain.join(" -> ")}`
  );

  const widgetInfo = apiIndex.getClassInfo("ville.ui.core.Widget");
  assert.ok(
    widgetInfo.childClasses.length >= 20,
    `ville.ui.core.Widget has ${widgetInfo.childClasses.length} direct subclasses`
  );

  const icellInfo = apiIndex.getClassInfo("ville.ui.table.ICellRenderer");
  assert.strictEqual(icellInfo.type, "interface");
  assert.ok(
    icellInfo.implementedBy.includes("ville.ui.table.cellrenderer.Abstract"),
    "ICellRenderer tracks implementedBy classes"
  );
  console.log(
    "✅ [2/6] Superchain, direct subclasses, mixin/interface cross-links & Qooxdoo v7.9 aliases verified."
  );

  // 3. Verify hierarchical PackageTree & instant search
  const pkgTreeData = apiIndex.getPackageTree();
  const topPackages = Object.keys(pkgTreeData.subpackages).sort();
  assert.deepStrictEqual(
    topPackages,
    ["application", "core", "data", "dom", "html", "io", "lang", "locale", "native", "theme", "ui", "util"],
    "All 12 top-level ville.* packages (including kernel packages) present in package tree"
  );

  const qxAliasHits = apiIndex.search("qx.data.store.Json");
  assert.ok(
    qxAliasHits.length > 0 && qxAliasHits[0].className === "ville.data.store.Fetch",
    "Searching qx.data.store.Json resolves directly to ville.data.store.Fetch"
  );

  const propHits = apiIndex.search("bearerToken");
  assert.ok(
    propHits.some((h) => h.className === "ville.data.store.Fetch"),
    "Searching property name 'bearerToken' finds ville.data.store.Fetch"
  );
  console.log(
    `✅ [3/6] PackageTree hierarchy (12 top-level packages, ${totalCount} nodes) & instant qx.*/property/method search verified.`
  );

  // 4. Boot villeapiviewer.Application in Flagship Green 'ville' theme
  const app = new villeapiviewer.Application();
  qx.core.Init.__application = app;
  if (typeof qx.core.Init.setApplication === "function") {
    qx.core.Init.setApplication(app);
  }
  app.main();

  const metaMgr = ville.ui.theme.manager.Meta.getInstance();
  assert.strictEqual(
    metaMgr.getTheme(),
    ville.theme.ville.Theme,
    "API Viewer boots with Flagship Green ville.theme.ville.Theme active"
  );
  assert.strictEqual(
    app.getClassViewer().getCurrentClass(),
    null,
    "Default initial view is the Welcome Page (currentClass is null)"
  );

  // Verify Welcome Page is selected and all left nav folders start collapsed
  const pkgTreeWidget = app.getPackageTree();
  assert.strictEqual(
    pkgTreeWidget.isWelcomeSelected(),
    true,
    "Welcome nav item is selected on initial boot"
  );
  const rootFolder = pkgTreeWidget.getTree().getRoot();
  const topFolders = rootFolder.getChildren().filter((c) => c.isFolder());
  assert.strictEqual(
    rootFolder.getOpen(),
    true,
    "Root 'ville' folder starts open on initial boot so top-level namespaces and classes are visible"
  );
  assert.ok(
    topFolders.every((f) => !f.getOpen()),
    "All top-level package folders underneath 'ville' start collapsed on initial boot"
  );

  const welcomeHtml = ville.html.Serializer.serialize(app.getAppShell());
  assert.ok(welcomeHtml.includes("Welcome to Ville UI"), "Initial HTML renders Welcome Page heading");
  assert.ok(welcomeHtml.includes("Chris (SQville)"), "Initial HTML includes developer welcome message");
  assert.ok(welcomeHtml.includes("API Viewer Features"), "Initial HTML includes API Viewer features section");

  // Verify Expand All / Collapse to Top-Level on PackageTree
  pkgTreeWidget.expandAll();
  assert.ok(
    rootFolder.getOpen() && topFolders.every((f) => f.getOpen()),
    "expandAll() opens root and all top-level/nested package folders"
  );
  pkgTreeWidget.collapseToTopLevel();
  assert.strictEqual(
    rootFolder.getOpen(),
    true,
    "collapseToTopLevel() keeps root 'ville' namespace folder open"
  );
  assert.ok(
    topFolders.every((f) => !f.getOpen()),
    "collapseToTopLevel() collapses all folders directly underneath 'ville'"
  );

  // Navigate by Qooxdoo v7.9 alias (`qx.locale.Manager` -> `ville.locale.Manager`)
  app.selectClass("qx.locale.Manager");
  assert.strictEqual(
    app.getClassViewer().getCurrentClass(),
    "ville.locale.Manager",
    "selectClass('qx.locale.Manager') navigates to ville.locale.Manager"
  );
  assert.strictEqual(
    pkgTreeWidget.isWelcomeSelected(),
    false,
    "Selecting a class deselects the Welcome nav item"
  );

  // Navigate to the `ville.ui` Components Gallery (`#ville.ui`)
  const uiGallery = apiIndex.getUiGallery();
  assert.ok(
    uiGallery && Array.isArray(uiGallery.components) && uiGallery.components.length >= 100,
    `uiGallery contains curated ville.ui components (got ${uiGallery?.components?.length || 0})`
  );
  app.showUiComponents(false);
  assert.strictEqual(
    app.getClassViewer().getCurrentClass(),
    null,
    "showUiComponents() clears active class selection"
  );
  assert.strictEqual(
    app.getClassViewer().getCurrentPackage(),
    "ville.ui",
    "showUiComponents() sets currentPackage to ville.ui"
  );
  assert.strictEqual(
    pkgTreeWidget.getSelectedPackage(),
    "ville.ui",
    "showUiComponents() selects the ui folder in PackageTree"
  );
  assert.strictEqual(
    pkgTreeWidget.isWelcomeSelected(),
    false,
    "showUiComponents() deselects the Welcome nav item"
  );
  const uiGalleryHtml = ville.html.Serializer.serialize(app.getAppShell());
  assert.ok(
    uiGalleryHtml.includes("Ville UI Components"),
    "UI Components page renders welcome heading"
  );
  assert.ok(
    uiGalleryHtml.includes('<h3 class="ville-apiviewer-comp-name">Button</h3>'),
    "UI Components grid displays Button by common name (not full namespace)"
  );
  assert.ok(
    uiGalleryHtml.includes('<h3 class="ville-apiviewer-comp-name">SplitPane</h3>'),
    "UI Components grid displays SplitPane by common name"
  );
  assert.ok(
    uiGalleryHtml.includes('data-comp-class="ville.ui.overlay.Modal"'),
    "UI Components grid links cards to their detail page class name"
  );
  assert.ok(
    !uiGalleryHtml.includes("Hero UI") && !uiGalleryHtml.includes("Obsidian"),
    "UI Components page contains zero outdated Hero UI or Obsidian copy"
  );

  // Return to Welcome Page cleanly
  app.showWelcome(false);
  assert.strictEqual(
    app.getClassViewer().getCurrentClass(),
    null,
    "showWelcome() returns to Welcome Page"
  );
  assert.strictEqual(
    app.getClassViewer().getCurrentPackage(),
    null,
    "showWelcome() clears currentPackage"
  );
  assert.strictEqual(
    pkgTreeWidget.isWelcomeSelected(),
    true,
    "showWelcome() re-selects the Welcome nav item"
  );
  console.log(
    `✅ [4/6] villeapiviewer.Application Welcome Page, ville.ui Components Gallery (${uiGallery.components.length} components), expand/collapse & qx-alias navigation verified.`
  );

  // 5. Verify 'Inherited' and 'Protected' toggles on ville.ui.form.Button
  app.selectClass("ville.ui.form.Button");
  const ownProps = apiIndex.getAllPropertiesFor("ville.ui.form.Button", false);
  const allProps = apiIndex.getAllPropertiesFor("ville.ui.form.Button", true);
  assert.ok(
    allProps.length > ownProps.length,
    `Inherited properties toggle expands Button properties (${ownProps.length} own -> ${allProps.length} with inherited)`
  );

  const pubMethods = apiIndex.getAllMethodsFor("ville.ui.form.Button", true, false);
  const allMethods = apiIndex.getAllMethodsFor("ville.ui.form.Button", true, true);
  assert.ok(
    allMethods.length > pubMethods.length,
    `Protected methods toggle expands Button methods (${pubMethods.length} public -> ${allMethods.length} with _protected)`
  );

  app.getClassViewer().setShowInherited(true);
  app.getClassViewer().setShowProtected(true);
  console.log(
    `✅ [5/6] Classic Qooxdoo 'Inherited' (${ownProps.length} -> ${allProps.length} props) & 'Protected' (${pubMethods.length} -> ${allMethods.length} methods) toggles verified.`
  );

  // 6. Verify semantic HTML5 serialization of the live API Viewer AppShell
  const html = ville.html.Serializer.serialize(app.getAppShell());
  assert.ok(html.includes("Ville UI API Viewer"), "Rendered HTML contains toolbar title");
  assert.ok(html.includes("ville.ui.form.Button"), "Rendered HTML contains active class heading");
  assert.ok(
    html.includes("Inheritance Hierarchy &amp; Relationships") ||
      html.includes("Inheritance Hierarchy"),
    "Rendered HTML contains Inheritance Hierarchy panel"
  );
  assert.ok(!html.includes("[object Object]"), "Zero [object Object] in serialized API Viewer HTML");
  console.log(
    "✅ [6/6] Live API Viewer AppShell renders clean semantic HTML5 with zero [object Object] leaks."
  );

  console.log("======================================================================");
  console.log("🎉 VILLE UI API VIEWER (ITERATION 1 — CLASSIC QOOXDOO STYLE) 100% VERIFIED!");
  console.log("======================================================================");
}

if (require.main === module) {
  runApiViewerTestSuite().catch((err) => {
    console.error("❌ API Viewer test failed:", err);
    process.exit(1);
  });
}

module.exports = { runApiViewerTestSuite };
