# Ville UI API Viewer (`@villesoftware/villeui-apiviewer`)

**Live API Viewer:** [https://ville-software.github.io/villeui-apiviewer/](https://ville-software.github.io/villeui-apiviewer/)  
**Live Flagship Demos:** [https://ville-software.github.io/villeui-demos/](https://ville-software.github.io/villeui-demos/)

Classic Qooxdoo-style API Viewer built 100% with **Ville UI (`@villeui/core` v1.0.0 Guadalupe)** widgets and styled with the Flagship Green **`ville` theme** (`ville.theme.ville.Theme`).

## Highlights

- **100% Pure ES2025 `.js` + JSDoc (`villeapiviewer.*`)**: Zero TypeScript `.ts` files, zero legacy `qx.ui.*` files, zero `cssuc` remnants.
- **269 Path B Definitions Indexed (`tools/build-apiviewer.js`)**: Introspects all 236 classes, mixins, interfaces, and themes from `../ville/source/class/ville/**` plus 33 `ville-kernel.js` primitives, emitting machine-readable `dist/apidata/api-index.json` with inheritance chains, direct subclasses, mixin/interface cross-links, and bidirectional Qooxdoo v7.9 aliases (`QX7_TO_VILLEUI_CLASS_MAP.json`).
- **Interactive Workspace (`villeapiviewer.Application`)**:
  - **Top ToolBar**: Brand header, **Key** legend modal (`ville.ui.overlay.Modal`), **`Inherited`** and **`Protected`** toggles, and a `localStorage`-persisted **Light / Dark** switcher.
  - **Draggable SplitPane (`ville.ui.splitpane.Pane`)**: Resizable left package tree and main viewer with persisted width ratio.
  - **Package & Class Tree (`villeapiviewer.ui.PackageTree`)**: **Expand All** / **Collapse to Top-Level** controls, semantic SVG definition-type icons (Class, Abstract, Static, Singleton, Mixin, Interface, Theme), and instant search across class names, `qx.*` equivalents, properties, methods, and events.
  - **Class Documentation Viewer (`villeapiviewer.ui.ClassViewer`)**: Color-coded definition badges, formatted JSDoc Markdown prose, visibility-colored method cards (`public`, `protected`, `private`, `@override`, `inherited`, `@deprecated`), and URL hash deep-linking.

## Commands

```bash
npm run test:api
npm run serve
```
