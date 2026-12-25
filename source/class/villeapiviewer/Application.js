/**
 * Ville UI v1.0.0 (`Guadalupe` — Iteration 1) Classic Qooxdoo-Style API Viewer Application
 * (`villeapiviewer.Application`).
 *
 * Built 100% with Path B Ville UI widgets, featuring:
 *  - Flagship Green `ville` theme (`ville.theme.ville.Theme`)
 *  - `localStorage`-persisted Light/Dark switcher
 *  - Draggable horizontal `ville.ui.splitpane.Pane` splitter with `localStorage`-persisted width
 */
qx.Class.define("villeapiviewer.Application", {
  extend: ville.ui.application.Standalone,

  statics: {
    COLOR_SCHEME_STORAGE_KEY: "ville_apiviewer_color_scheme",
    SPLIT_RATIO_STORAGE_KEY: "ville_apiviewer_split_ratio"
  },

  construct() {
    super();
  },

  members: {
    /** @type {villeapiviewer.dao.ApiIndex} @private */
    __apiIndex: null,

    /** @type {ville.ui.layout.AppShell} @private */
    __appShell: null,

    /** @type {ville.ui.splitpane.Pane} @private */
    __splitPane: null,

    /** @type {villeapiviewer.ui.PackageTree} @private */
    __packageTree: null,

    /** @type {villeapiviewer.ui.ClassViewer} @private */
    __classViewer: null,

    /** @type {ville.ui.core.Box|null} @private */
    __mainPane: null,

    /** @type {ville.ui.form.Button} @private */
    __btnLegend: null,

    /** @type {ville.ui.overlay.Modal|null} @private */
    __legendModal: null,

    /** @type {ville.ui.form.ToggleButton} @private */
    __btnInherited: null,

    /** @type {ville.ui.form.ToggleButton} @private */
    __btnProtected: null,

    /** @type {ville.ui.form.ToggleButton} @private */
    __btnDarkScheme: null,

    _readSavedColorScheme() {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          const saved = window.localStorage.getItem(
            villeapiviewer.Application.COLOR_SCHEME_STORAGE_KEY
          );
          if (saved === "dark" || saved === "light") {
            return saved;
          }
        }
      } catch (_) {}
      if (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        return "dark";
      }
      return "light";
    },

    _saveColorScheme(scheme) {
      const normalized = scheme === "dark" ? "dark" : "light";
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(
            villeapiviewer.Application.COLOR_SCHEME_STORAGE_KEY,
            normalized
          );
        }
      } catch (_) {}
      const metaMgr = ville.ui.theme.manager.Meta.getInstance();
      if (metaMgr && typeof metaMgr.setColorScheme === "function") {
        metaMgr.setColorScheme(normalized);
      }
      if (typeof document !== "undefined" && document.documentElement) {
        const rootEl = document.documentElement;
        rootEl.setAttribute("data-mantine-color-scheme", normalized);
        rootEl.setAttribute("data-theme", normalized);
        rootEl.classList.toggle("dark", normalized === "dark");
        rootEl.classList.toggle("light", normalized !== "dark");
      }
    },

    _readSavedSplitRatio() {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          const raw = window.localStorage.getItem(
            villeapiviewer.Application.SPLIT_RATIO_STORAGE_KEY
          );
          const parsed = raw != null ? parseFloat(raw) : NaN;
          if (Number.isFinite(parsed) && parsed >= 0.12 && parsed <= 0.55) {
            return parsed;
          }
        }
      } catch (_) {}
      return 0.22;
    },

    _saveSplitRatio(ratio) {
      if (!Number.isFinite(ratio)) return;
      const clamped = Math.max(0.12, Math.min(0.55, Number(ratio.toFixed(4))));
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(
            villeapiviewer.Application.SPLIT_RATIO_STORAGE_KEY,
            String(clamped)
          );
        }
      } catch (_) {}
    },

    main() {
      super.main();

      // Activate Flagship Green "ville" theme & restore persisted Light/Dark preference
      const metaMgr = ville.ui.theme.manager.Meta.getInstance();
      if (metaMgr && ville.theme && ville.theme.ville && ville.theme.ville.Theme) {
        metaMgr.setTheme(ville.theme.ville.Theme);
      }
      const initialScheme = this._readSavedColorScheme();
      this._saveColorScheme(initialScheme);

      this.__apiIndex = villeapiviewer.dao.ApiIndex.getInstance();

      // Build classic Qooxdoo API Viewer AppShell (Top ToolBar + Draggable SplitPane Body)
      this.__appShell = new ville.ui.layout.AppShell();
      this.__appShell.addClass("ville-apiviewer-shell");

      // 1. Top ToolBar (`header` region)
      const toolbar = new ville.ui.toolbar.ToolBar();
      toolbar.addClass("ville-apiviewer-toolbar");

      const brandGroup = new ville.ui.layout.HGroup({ gap: "sm", align: "center" });
      const logoImg = new ville.ui.basic.Image("./assets/villeui_logo.svg", "Ville UI Logo", 26, 26);
      logoImg.setStyles({ flexShrink: "0" });
      const appTitle = new ville.ui.typography.Title(3, "Ville UI API Viewer");
      const countBadge = new ville.ui.form.Tag(
        `v1.0.0 Guadalupe · ${this.__apiIndex.getClassCount()} Classes & Kernel`
      );
      brandGroup.add(logoImg, appTitle, countBadge);

      const controlsGroup = new ville.ui.layout.HGroup({ gap: "sm", align: "center" });

      this.__btnLegend = new ville.ui.form.Button("Key", "KEY", "default");
      this.__btnLegend.set({ size: "xs" });
      this.__btnLegend.setToolTipText("Icon & visibility key");
      this.__btnLegend.getContentElement().setAttribute("aria-label", "Open icon and visibility key");
      this.__btnLegend.addListener("execute", () => {
        this.openLegendModal();
      });

      this.__btnInherited = new ville.ui.form.ToggleButton("Inherited", null, false);
      this.__btnInherited.set({ variant: "default", size: "xs" });
      this.__btnInherited.addListener("changeValue", (e) => {
        this.__classViewer.setShowInherited(Boolean(e.getData()));
      });

      this.__btnProtected = new ville.ui.form.ToggleButton("Protected", null, false);
      this.__btnProtected.set({ variant: "default", size: "xs" });
      this.__btnProtected.addListener("changeValue", (e) => {
        this.__classViewer.setShowProtected(Boolean(e.getData()));
      });

      const isInitialDark = initialScheme === "dark";
      this.__btnDarkScheme = new ville.ui.form.ToggleButton(
        isInitialDark ? "Dark" : "Light",
        isInitialDark ? "MOON" : "SUN",
        isInitialDark
      );
      this.__btnDarkScheme.set({ variant: "default", size: "xs" });
      this.__btnDarkScheme.setToolTipText("Toggle Light / Dark theme (saved to localStorage)");
      this.__btnDarkScheme.addListener("changeValue", (e) => {
        const isDark = Boolean(e.getData());
        this.__btnDarkScheme.setLabel(isDark ? "Dark" : "Light");
        this.__btnDarkScheme.setIcon(isDark ? "MOON" : "SUN");
        this._saveColorScheme(isDark ? "dark" : "light");
      });

      controlsGroup.add(
        this.__btnLegend,
        this.__btnInherited,
        this.__btnProtected,
        this.__btnDarkScheme
      );
      toolbar.add(brandGroup);
      toolbar.addSpacer();
      toolbar.add(controlsGroup);

      // 2. Draggable Horizontal SplitPane (`ville.ui.splitpane.Pane`) with persisted width
      this.__splitPane = new ville.ui.splitpane.Pane("horizontal");
      this.__splitPane.addClass("ville-apiviewer-splitpane");

      const leftPane = new ville.ui.core.Box("nav");
      leftPane.addClass("ville-apiviewer-nav-pane");
      leftPane.setAttribute("aria-label", "API Packages");
      leftPane.setMinWidth(200);

      this.__packageTree = new villeapiviewer.ui.PackageTree(this.__apiIndex);
      this.__packageTree.addListener("selectClass", (e) => {
        this.selectClass(e.getData(), true);
      });
      this.__packageTree.addListener("selectPackage", (e) => {
        if (e.getData() === "ville.ui") {
          this.showUiComponents(true, { preserveOpenState: true });
        }
      });
      this.__packageTree.addListener("selectWelcome", () => {
        this.showWelcome(true);
      });
      leftPane.add(this.__packageTree);

      const rightPane = new ville.ui.core.Box("div");
      rightPane.addClass("ville-apiviewer-main-pane");
      rightPane.setMinWidth(340);
      this.__mainPane = rightPane;

      this.__classViewer = new villeapiviewer.ui.ClassViewer(this.__apiIndex);
      this.__classViewer.addListener("navigateClass", (e) => {
        this.selectClass(e.getData(), true);
      });
      this.__classViewer.addListener("navigatePackage", (e) => {
        if (e.getData() === "ville.ui") {
          this.showUiComponents(true);
        }
      });
      rightPane.add(this.__classViewer);

      const initialRatio = this._readSavedSplitRatio();
      this.__splitPane.add(leftPane, initialRatio);
      this.__splitPane.add(rightPane, Number((1 - initialRatio).toFixed(4)));
      this.__splitPane.addListener("changeSplit", (e) => {
        const d = e.getData();
        if (d && typeof d.firstFlex === "number") {
          this._saveSplitRatio(d.firstFlex);
        }
      });

      this.__appShell.getHeader().add(toolbar);
      this.__appShell.getMain().add(this.__splitPane);

      const root = this.getRoot();
      if (root && typeof root.add === "function") {
        root.add(this.__appShell, { edge: 0 });
      }

      // Mount to DOM if running in browser
      if (typeof document !== "undefined") {
        const mountEl = document.getElementById("ville-apiviewer-root");
        const domEl =
          this.__appShell.getContentElement() &&
          this.__appShell.getContentElement().getDomElement();
        if (mountEl && domEl && !mountEl.contains(domEl)) {
          mountEl.replaceChildren();
          mountEl.appendChild(domEl);
        }
      }

      // Wire URL hash deep-linking (#ville.ui, #ville.ui.table.Table) or default to Welcome Page
      const isUiHash = (h) => {
        const lower = String(h || "").toLowerCase();
        return lower === "ville.ui" || lower === "ui" || lower === "components";
      };
      const initialHash =
        typeof window !== "undefined" && window.location && window.location.hash
          ? window.location.hash.slice(1).trim()
          : "";
      if (initialHash && isUiHash(initialHash)) {
        this.showUiComponents(false);
      } else if (initialHash && this.__apiIndex.getClassInfo(initialHash)) {
        this.selectClass(initialHash, false);
      } else {
        this.showWelcome(false);
      }

      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("hashchange", () => {
          const target = (window.location.hash || "").replace(/^#/, "").trim();
          if (!target || target.toLowerCase() === "welcome") {
            this.showWelcome(false);
          } else if (isUiHash(target)) {
            if (this.__classViewer.getCurrentPackage() !== "ville.ui") {
              this.showUiComponents(false);
            }
          } else if (this.__apiIndex.getClassInfo(target)) {
            if (this.__classViewer.getCurrentClass() !== this.__apiIndex.getClassInfo(target).name) {
              this.selectClass(target, false);
            }
          }
        });
      }
    },

    _scrollMainToTop() {
      const domEl =
        this.__mainPane &&
        this.__mainPane.getContentElement() &&
        this.__mainPane.getContentElement().getDomElement();
      if (domEl) {
        domEl.scrollTop = 0;
      }
    },

    /**
     * Displays the API Viewer Welcome Page, highlights the Welcome nav item,
     * clears package tree selection, and optionally clears `window.location.hash`.
     *
     * @param {boolean} [updateHash=true] Whether to clear `window.location.hash`.
     */
    showWelcome(updateHash = true) {
      this.__classViewer.setCurrentClass(null);
      this.__classViewer.renderWelcomeView();
      this.__packageTree.setWelcomeSelected(true);
      this._scrollMainToTop();
      if (updateHash && typeof window !== "undefined" && window.location && window.location.hash) {
        if (window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
        } else {
          window.location.hash = "";
        }
      }
    },

    /**
     * Displays the visual `ville.ui` Components Gallery page, selects the `ui` folder
     * in the PackageTree, and optionally sets `window.location.hash` to `#ville.ui`.
     *
     * @param {boolean} [updateHash=true] Whether to update `window.location.hash`.
     * @param {{ preserveOpenState?: boolean }} [options] Optional tree-expansion behavior.
     */
    showUiComponents(updateHash = true, options = {}) {
      this.__classViewer.setCurrentClass(null);
      if (this.__classViewer.getCurrentPackage() !== "ville.ui") {
        this.__classViewer.renderUiComponentsView();
        this._scrollMainToTop();
      }
      this.__packageTree.selectPackageNode("ville.ui", options);
      if (
        updateHash &&
        typeof window !== "undefined" &&
        window.location &&
        window.location.hash !== "#ville.ui"
      ) {
        window.location.hash = "ville.ui";
      }
    },

    /**
     * Navigates the API Viewer to `className`, updating the ClassViewer, PackageTree
     * selection, and optionally `window.location.hash`.
     *
     * @param {string} className Full dotted class name or `qx.*` alias.
     * @param {boolean} [updateHash=true] Whether to update `window.location.hash`.
     */
    selectClass(className, updateHash = true) {
      const info = this.__apiIndex.getClassInfo(className);
      if (!info) return;
      this.__packageTree.setWelcomeSelected(false);
      this.__classViewer.setCurrentClass(info.name);
      this.__packageTree.selectClassNode(info.name);
      this._scrollMainToTop();
      if (
        updateHash &&
        typeof window !== "undefined" &&
        window.location &&
        window.location.hash !== `#${info.name}`
      ) {
        window.location.hash = info.name;
      }
    },

    /**
     * Opens the API Viewer Legend modal listing all definition-type icons
     * and method visibility/modifier color badges.
     */
    openLegendModal() {
      if (!this.__legendModal) {
        this.__legendModal = this._buildLegendModal();
      }
      this.__legendModal.open();
    },

    /**
     * Builds the native `<dialog>` Legend modal (`ville.ui.overlay.Modal`).
     *
     * @returns {ville.ui.overlay.Modal}
     * @protected
     */
    _buildLegendModal() {
      const modal = new ville.ui.overlay.Modal("API Viewer Key & Legend");
      modal.setSize("lg");
      modal.addClass("ville-apiviewer-legend-modal");

      const glyphs = (ville.ui.icon && ville.ui.icon.Default && ville.ui.icon.Default.GLYPHS) || {};
      const renderGlyph = (key) => {
        const g = glyphs[key];
        if (!g) return "";
        return (
          `<svg width="16" height="16" viewBox="${g.viewBox || "0 0 24 24"}" ` +
          `fill="${g.fill || "none"}" stroke="${g.stroke || "currentColor"}" ` +
          `stroke-width="${g.strokeWidth || "2"}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
          `${g.markup || ""}</svg>`
        );
      };

      const typeItems = [
        {
          icon: "API_CLASS",
          badge: "Class",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--class",
          desc: "Standard instantiable Path B class (qx.Class.define)."
        },
        {
          icon: "API_ABSTRACT",
          badge: "Abstract Class",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--abstract",
          desc: "Base blueprint class (type: \"abstract\") meant to be subclassed."
        },
        {
          icon: "API_STATIC",
          badge: "Static Class",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--static",
          desc: "Utility class (type: \"static\") exposing static members only."
        },
        {
          icon: "API_SINGLETON",
          badge: "Singleton",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--singleton",
          desc: "Single shared instance (type: \"singleton\"), accessed via getInstance()."
        },
        {
          icon: "API_MIXIN",
          badge: "Mixin",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--mixin",
          desc: "Reusable trait (qx.Mixin.define) composed into classes via include."
        },
        {
          icon: "API_INTERFACE",
          badge: "Interface",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--interface",
          desc: "Formal contract (qx.Interface.define) enforced via implement."
        },
        {
          icon: "API_THEME",
          badge: "Theme",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--theme",
          desc: "Theme definition (qx.Theme.define) for colors, tokens, and appearances."
        },
        {
          icon: "API_KERNEL",
          badge: "Kernel",
          cls: "ville-apiviewer-type-badge ville-apiviewer-type-badge--kernel",
          desc: "Core runtime primitive provided by ville-kernel.js (OOP, properties, events, and binding mirrored on ville.* and qx.*)."
        },
        {
          icon: "FOLDER",
          badge: "Package",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-inherited",
          desc: "Hierarchical namespace folder grouping related API definitions."
        }
      ];

      const visItems = [
        {
          badge: "public",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-public",
          swatch: "var(--api-vis-public)",
          desc: "Standard consumer API available on every instance."
        },
        {
          badge: "protected",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-protected",
          swatch: "var(--api-vis-protected)",
          desc: "Subclass extension hook prefixed with _ (toggle via Protected)."
        },
        {
          badge: "private",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-private",
          swatch: "var(--api-vis-private)",
          desc: "Internal implementation member prefixed with __."
        },
        {
          badge: "static",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-static",
          swatch: "var(--api-vis-static)",
          desc: "Class-level helper method or constant defined in statics."
        },
        {
          badge: "inherited",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-inherited",
          swatch: "var(--api-vis-inherited)",
          desc: "Inherited from a superclass or included mixin (toggle via Inherited)."
        },
        {
          badge: "@override",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-override",
          swatch: "var(--api-vis-override)",
          desc: "Refines or extends a method defined on a superclass."
        },
        {
          badge: "@deprecated",
          cls: "ville-apiviewer-vis-badge ville-apiviewer-badge-deprecated",
          swatch: "var(--api-vis-deprecated)",
          desc: "Scheduled for removal in a future release."
        }
      ];

      const typeHtml = typeItems
        .map(
          (item) =>
            `<div class="ville-apiviewer-legend-item">` +
              `<div class="ville-apiviewer-legend-head">` +
                `<span class="ville-apiviewer-legend-icon">${renderGlyph(item.icon)}</span>` +
                `<span class="ville-apiviewer-legend-pill ${item.cls}">${item.badge}</span>` +
              `</div>` +
              `<p class="ville-apiviewer-legend-desc">${item.desc}</p>` +
            `</div>`
        )
        .join("");

      const visHtml = visItems
        .map(
          (item) =>
            `<div class="ville-apiviewer-legend-item" style="border-left: 3px solid ${item.swatch};">` +
              `<div class="ville-apiviewer-legend-head">` +
                `<span class="ville-apiviewer-legend-pill ${item.cls}">${item.badge}</span>` +
              `</div>` +
              `<p class="ville-apiviewer-legend-desc">${item.desc}</p>` +
            `</div>`
        )
        .join("");

      const bodyBox = new ville.ui.core.Box("div");
      bodyBox.addClass("ville-apiviewer-legend-body");
      bodyBox.getContentElement().setAttribute(
        "html",
        `<div class="ville-apiviewer-legend-section">` +
          `<h4 class="ville-apiviewer-legend-heading">Definition &amp; File Type Icons</h4>` +
          `<div class="ville-apiviewer-legend-grid">${typeHtml}</div>` +
        `</div>` +
        `<div class="ville-apiviewer-legend-section">` +
          `<h4 class="ville-apiviewer-legend-heading">Method Visibility &amp; Member Badges</h4>` +
          `<div class="ville-apiviewer-legend-grid">${visHtml}</div>` +
        `</div>`
      );

      modal.add(bodyBox);
      return modal;
    },

    getAppShell() {
      return this.__appShell;
    },

    getSplitPane() {
      return this.__splitPane;
    },

    getPackageTree() {
      return this.__packageTree;
    },

    getClassViewer() {
      return this.__classViewer;
    },

    getApiIndex() {
      return this.__apiIndex;
    }
  }
});
