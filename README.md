# Ville UI API Viewer (`@villesoftware/villeui-apiviewer`)

Classic Qooxdoo-style API Viewer built 100% with **Ville UI (`@villeui/core` v1.0.0 Guadalupe)** widgets and styled with the Flagship Green **`ville` theme** (`ville.theme.ville.Theme`).

## Iteration 1 (Friends & Family Evaluation + Qooxdoo Community Outreach)

- **100% Pure ES2025 `.js` + JSDoc (`villeapiviewer.*`)**: Zero TypeScript `.ts` files, zero legacy `qx.ui.*` files, zero `cssuc` remnants.
- **237 Path B Definitions Indexed (`tools/build-apiviewer.js`)**:
  - Introspects all 237 classes, mixins, interfaces, and themes from `../ville/source/class/ville/**`.
  - Extracts top-level JSDoc descriptions, `@example` usage blocks, constructor signatures (`construct`), reactive `properties` (with generated accessors `get*`, `set*`, `is*`, `toggle*`, `reset*`), `events`, public/protected `members` methods, and `statics`.
  - Computes full ancestor chains (`superchain`), direct subclasses (`childClasses`), mixin inclusions (`include` / `mixedInto`), interface implementations (`implement` / `implementedBy`), and bidirectional **Qooxdoo v7.9 aliases** (`QX7_TO_VILLEUI_CLASS_MAP.json`).
- **Classic Qooxdoo API Viewer Layout (`villeapiviewer.Application`)**:
  - **Top ToolBar (`ville.ui.toolbar.ToolBar`)**: Flagship brand header + classic Qooxdoo **`Inherited`**, **`Protected`**, and **`Dark Theme`** toggle buttons (`ville.ui.form.ToggleButton`).
  - **Left Package & Class Tree (`villeapiviewer.ui.PackageTree`)**: Hierarchical `ville.ui.tree.Tree` (`TreeFolder` + `TreeFile` stamped with `[C]`, `[M]`, `[I]`, `[T]`) across all 9 top-level `ville.*` packages (`core`, `data`, `dom`, `html`, `io`, `locale`, `native`, `theme`, `ui`), plus instant filter search across class names, `qx.*` equivalents, properties, methods, and events.
  - **Main Class Documentation Viewer (`villeapiviewer.ui.ClassViewer`)**: Class banner, clickable Inheritance Hierarchy & Relationships panel, Constructor parameter table, Properties table, Events table, Methods cards, and Statics table, synchronized with URL hash deep-linking (`#ville.ui.table.Table`, `#ville.data.store.Fetch`, etc.).

## Commands

```bash
# Build dist/apidata/api-index.json, dist/apiviewer.bundle.js & dist/index.html and run all 6 verification gates
npm run test:api

# Serve locally on port 8090
npm run serve
```

## Iteration 2 Roadmap

- Add **Getting Started** documentation guides and **Hero UI / Mantine-style interactive "Isle" widget playgrounds** demonstrating every feature, variant, and state of each Ville UI widget.
- Dogfood **Ville UI SSG (`ville.html.Serializer`)** to pre-render static HTML pages for instant documentation loads and search indexing.
