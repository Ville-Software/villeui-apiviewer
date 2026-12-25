/**
 * Left Navigation Sidebar for the Ville UI API Viewer (`villeapiviewer.ui.PackageTree`).
 *
 * Styled to match the `ville` theme's sidebar navigation tree (`NavLink` pill rows,
 * subtle `1px` vertical guide lines, Flagship Green active selection, and live filter search).
 */
qx.Class.define("villeapiviewer.ui.PackageTree", {
  extend: ville.ui.layout.VStack,

  events: {
    /** Fired when a class, mixin, interface, or theme is selected (`data`: full class name). */
    selectClass: "qx.event.type.Data",

    /** Fired when a package folder with a dedicated landing view (e.g. `"ville.ui"`) is selected. */
    selectPackage: "qx.event.type.Data",

    /** Fired when the user selects the Welcome Page navigation item. */
    selectWelcome: "qx.event.type.Event"
  },

  construct(apiIndex) {
    super({ gap: "sm" });
    this.__apiIndex = apiIndex || villeapiviewer.dao.ApiIndex.getInstance();
    this.__fileNodeMap = new Map();
    this.__folderNodeMap = new Map();
    this.__welcomeSelected = false;
    this.__selectedPackage = null;
    this.__suppressTreeEvents = false;
    this._registerApiTypeGlyphs();

    this.addClass("ville-apiviewer-sidebar");

    // 1. Instant Search Input (searches class names, qx.* aliases, properties, methods, events)
    this.__searchInput = new ville.ui.form.TextField("");
    this.__searchInput.setPlaceholder(
      `Filter ${this.__apiIndex.getClassCount()} classes, qx.*, props...`
    );
    this.__searchInput.addListener("input", (e) => {
      const val =
        e && typeof e.getData === "function"
          ? e.getData()
          : this.__searchInput.getValue();
      this._onSearchQueryChange(val || "");
    });
    this.__searchInput.addListener("changeValue", (e) => {
      this._onSearchQueryChange(e.getData() || "");
    });

    // 2. Dedicated Welcome Page navigation section (below Filter, above API Packages)
    this.__welcomeSection = new ville.ui.core.Box("div");
    this.__welcomeSection.addClass("ville-apiviewer-welcome-nav");

    const homeIconSvg =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/>' +
      '<path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' +
      "</svg>";

    this.__welcomeNavItem = new ville.ui.core.Box("button");
    this.__welcomeNavItem.addClass("ville-apiviewer-welcome-nav-item");
    this.__welcomeNavItem.getContentElement().setAttributes({
      type: "button",
      "data-selected": "false",
      html:
        `<span class="ville-apiviewer-welcome-nav-icon">${homeIconSvg}</span>` +
        `<span class="ville-apiviewer-welcome-nav-text">Welcome</span>`
    });
    this.__welcomeNavItem.addListener("click", () => {
      if (this.__searchInput && this.__searchInput.getValue()) {
        this.__searchInput.setValue("");
        this._onSearchQueryChange("");
      }
      this.fireEvent("selectWelcome");
    });
    this.__welcomeSection.add(this.__welcomeNavItem);

    // 3. Section header row (`API Packages (<count>)` + Expand All / Collapse All buttons)
    this.__statusText = new ville.ui.typography.Text(
      `API Packages (${this.__apiIndex.getClassCount()})`
    );
    this.__statusText.addClass("ville-apiviewer-section-label");

    const expandIconSvg =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/>' +
      "</svg>";
    const collapseIconSvg =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>' +
      "</svg>";

    this.__expandAllBtn = new ville.ui.form.Button(null, expandIconSvg, "subtle");
    this.__expandAllBtn.setSize("compact-xs");
    this.__expandAllBtn.addClass("ville-apiviewer-tree-action-btn");
    this.__expandAllBtn.getContentElement().setAttributes({
      title: "Expand all packages",
      "aria-label": "Expand all packages"
    });
    this.__expandAllBtn.addListener("execute", () => {
      this.expandAll();
    });

    this.__collapseAllBtn = new ville.ui.form.Button(null, collapseIconSvg, "subtle");
    this.__collapseAllBtn.setSize("compact-xs");
    this.__collapseAllBtn.addClass("ville-apiviewer-tree-action-btn");
    this.__collapseAllBtn.getContentElement().setAttributes({
      title: "Collapse to top-level packages",
      "aria-label": "Collapse to top-level packages"
    });
    this.__collapseAllBtn.addListener("execute", () => {
      this.collapseToTopLevel();
    });

    this.__treeActions = new ville.ui.layout.HGroup({ gap: "xs", align: "center", wrap: "nowrap" });
    this.__treeActions.addClass("ville-apiviewer-tree-actions");
    this.__treeActions.add(this.__expandAllBtn, this.__collapseAllBtn);

    this.__sectionHeader = new ville.ui.layout.HGroup({
      gap: "xs",
      justify: "space-between",
      align: "center",
      wrap: "nowrap"
    });
    this.__sectionHeader.addClass("ville-apiviewer-section-header");
    this.__sectionHeader.add(this.__statusText, this.__treeActions);

    // 4. Hierarchical Package Tree (`ville.ui.tree.Tree` styled as `ville` nav tree)
    this.__tree = new ville.ui.tree.Tree();
    this.__tree.addClass("ville-apiviewer-nav-tree");
    this.__tree.setWithLines(false);
    this._buildPackageTreeNodes();

    this.__tree.addListener("changeSelection", (e) => {
      if (this.__suppressTreeEvents) return;
      const sel = e.getData() || [];
      const first = sel[0];
      if (first && typeof first.getModel === "function") {
        const modelVal = first.getModel();
        if (modelVal && this.__apiIndex.getClassInfo(modelVal)) {
          this.__selectedPackage = null;
          this.fireDataEvent("selectClass", modelVal);
        } else if (modelVal === "ville.ui") {
          this.__selectedPackage = "ville.ui";
          this.fireDataEvent("selectPackage", "ville.ui");
        }
      }
    });

    this.__tree.addListener("nodeClick", (e) => {
      if (this.__suppressTreeEvents) return;
      const info = e.getData();
      const node = info && info.node;
      if (node && typeof node.getModel === "function" && node.getModel() === "ville.ui") {
        if (this.__selectedPackage !== "ville.ui") {
          this.__selectedPackage = "ville.ui";
          this.fireDataEvent("selectPackage", "ville.ui");
        }
      }
    });

    // 5. Filtered Search Results Container (shown when search query is non-empty)
    this.__searchResultsBox = new ville.ui.layout.VStack({ gap: "xs" });
    this.__searchResultsBox.setVisibility("excluded");

    this.add(
      this.__searchInput,
      this.__welcomeSection,
      this.__sectionHeader,
      this.__tree,
      this.__searchResultsBox
    );
  },

  members: {
    /** @type {villeapiviewer.dao.ApiIndex} @private */
    __apiIndex: null,

    /** @type {ville.ui.form.TextField} @private */
    __searchInput: null,

    /** @type {ville.ui.core.Box} @private */
    __welcomeSection: null,

    /** @type {ville.ui.core.Box} @private */
    __welcomeNavItem: null,

    /** @type {boolean} @private */
    __welcomeSelected: false,

    /** @type {string|null} @private */
    __selectedPackage: null,

    /** @type {boolean} @private */
    __suppressTreeEvents: false,

    /** @type {ville.ui.typography.Text} @private */
    __statusText: null,

    /** @type {ville.ui.layout.HGroup} @private */
    __sectionHeader: null,

    /** @type {ville.ui.layout.HGroup} @private */
    __treeActions: null,

    /** @type {ville.ui.form.Button} @private */
    __expandAllBtn: null,

    /** @type {ville.ui.form.Button} @private */
    __collapseAllBtn: null,

    /** @type {ville.ui.tree.Tree} @private */
    __tree: null,

    /** @type {ville.ui.layout.VStack} @private */
    __searchResultsBox: null,

    /** @type {Map<string, ville.ui.tree.TreeFile>} @private */
    __fileNodeMap: null,

    /** @type {Map<string, ville.ui.tree.TreeFolder>} @private */
    __folderNodeMap: null,

    /**
     * Populates the `ville.ui.tree.Tree` with `TreeFolder` package nodes and
     * `TreeFile` class/mixin/interface/theme nodes.
     *
     * @protected
     */
    /**
     * Registers semantic SVG glyphs for Class, Abstract Class, Static Class,
     * Singleton, Mixin, Interface, and Theme nodes into `ville.ui.icon.Default.GLYPHS`.
     *
     * @protected
     */
    _registerApiTypeGlyphs() {
      const glyphs = ville.ui.icon && ville.ui.icon.Default && ville.ui.icon.Default.GLYPHS;
      if (!glyphs || glyphs.API_CLASS) return;

      glyphs.API_CLASS = {
        id: "ville-icon-api-class",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-class)",
        strokeWidth: "2",
        markup:
          '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'
      };
      glyphs.API_ABSTRACT = {
        id: "ville-icon-api-abstract",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-abstract)",
        strokeWidth: "2",
        markup:
          '<path stroke-dasharray="3 2" d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'
      };
      glyphs.API_STATIC = {
        id: "ville-icon-api-static",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-static)",
        strokeWidth: "2",
        markup:
          '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>'
      };
      glyphs.API_SINGLETON = {
        id: "ville-icon-api-singleton",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-singleton)",
        strokeWidth: "2",
        markup:
          '<path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41l-7.59-7.59a2.41 2.41 0 0 0-3.41 0Z"/>'
      };
      glyphs.API_MIXIN = {
        id: "ville-icon-api-mixin",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-mixin)",
        strokeWidth: "2",
        markup:
          '<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0Z"/>'
      };
      glyphs.API_INTERFACE = {
        id: "ville-icon-api-interface",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-interface)",
        strokeWidth: "2",
        markup:
          '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>'
      };
      glyphs.API_THEME = {
        id: "ville-icon-api-theme",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-theme)",
        strokeWidth: "2",
        markup:
          '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>'
      };
      glyphs.API_KERNEL = {
        id: "ville-icon-api-kernel",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "var(--api-type-kernel)",
        strokeWidth: "2",
        markup:
          '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>'
      };
    },

    /**
     * Resolves the semantic `GLYPHS` key for a given API definition descriptor.
     *
     * @param {Object} clsInfo API class descriptor.
     * @returns {string} Icon glyph key.
     * @protected
     */
    _resolveIconForDef(clsInfo) {
      if (clsInfo.type === "kernel") return "API_KERNEL";
      if (clsInfo.type === "mixin") return "API_MIXIN";
      if (clsInfo.type === "interface") return "API_INTERFACE";
      if (clsInfo.type === "theme") return "API_THEME";
      if (clsInfo.classType === "abstract") return "API_ABSTRACT";
      if (clsInfo.classType === "static") return "API_STATIC";
      if (clsInfo.classType === "singleton") return "API_SINGLETON";
      return "API_CLASS";
    },

    _buildPackageTreeNodes() {
      const pkgTree = this.__apiIndex.getPackageTree();
      const rootFolder = new ville.ui.tree.TreeFolder(
        `ville (${pkgTree.totalCount})`
      );
      rootFolder.setOpen(true);
      rootFolder.setModel("ville");
      this.__folderNodeMap.set("ville", rootFolder);

      const populateFolder = (pkgNode, folderWidget, depth) => {
        const subKeys = Object.keys(pkgNode.subpackages).sort();
        for (const subKey of subKeys) {
          const subPkg = pkgNode.subpackages[subKey];
          const subFolder = new ville.ui.tree.TreeFolder(
            `${subPkg.name} (${subPkg.totalCount})`
          );
          subFolder.setOpen(false);
          subFolder.setModel(subPkg.fullPackage);
          this.__folderNodeMap.set(subPkg.fullPackage, subFolder);
          populateFolder(subPkg, subFolder, depth + 1);
          folderWidget.add(subFolder);
        }

        const sortedClasses = (pkgNode.classes || []).toSorted((a, b) =>
          a.shortName.localeCompare(b.shortName)
        );
        for (const clsInfo of sortedClasses) {
          const iconKey = this._resolveIconForDef(clsInfo);
          const fileNode = new ville.ui.tree.TreeFile(
            clsInfo.shortName,
            iconKey,
            clsInfo.name
          );
          fileNode.setValue(clsInfo.name);
          this.__fileNodeMap.set(clsInfo.name, fileNode);
          folderWidget.add(fileNode);
        }
      };

      populateFolder(pkgTree, rootFolder, 0);
      this.__tree.setRoot(rootFolder);
    },

    /**
     * Handles live filtering when the user types in the search box.
     *
     * @param {string} query Search text.
     * @protected
     */
    _onSearchQueryChange(query) {
      const trimmed = String(query || "").trim();
      if (!trimmed) {
        this.__statusText.setText(
          `API Packages (${this.__apiIndex.getClassCount()})`
        );
        this.__treeActions.setVisibility("visible");
        this.__tree.setVisibility("visible");
        this.__searchResultsBox.setVisibility("excluded");
        return;
      }

      const hits = this.__apiIndex.search(trimmed);
      this.__statusText.setText(
        `${hits.length} match${hits.length === 1 ? "" : "es"} for "${trimmed}"`
      );
      this.__treeActions.setVisibility("excluded");
      this.__tree.setVisibility("excluded");
      this.__searchResultsBox.removeAll();
      this.__searchResultsBox.setVisibility("visible");

      for (const hit of hits.slice(0, 60)) {
        const navItem = new ville.ui.navigation.NavLink(
          `${hit.shortName} · ${hit.packageName || hit.className}`,
          `#${hit.className}`
        );
        navItem.addListener("click", () => {
          this.fireDataEvent("selectClass", hit.className);
        });
        this.__searchResultsBox.add(navItem);
      }
    },

    /**
     * Highlights or clears the dedicated Welcome Page navigation item.
     * When selected, clears any active selection in the package tree.
     *
     * @param {boolean} selected Whether the Welcome Page is currently active.
     */
    setWelcomeSelected(selected) {
      const isSelected = Boolean(selected);
      this.__welcomeSelected = isSelected;
      if (isSelected) {
        this.__selectedPackage = null;
      }
      if (this.__welcomeNavItem) {
        const el = this.__welcomeNavItem.getContentElement();
        el.setAttribute("data-selected", isSelected ? "true" : "false");
        if (isSelected) {
          el.setAttribute("aria-current", "page");
        } else {
          el.setAttribute("aria-current", null);
        }
      }
      if (isSelected && this.__tree) {
        this.__suppressTreeEvents = true;
        try {
          this.__tree.setSelection([]);
        } finally {
          this.__suppressTreeEvents = false;
        }
      }
    },

    /**
     * Returns whether the Welcome Page navigation item is currently selected.
     *
     * @returns {boolean}
     */
    isWelcomeSelected() {
      return this.__welcomeSelected;
    },

    /**
     * Programmatically highlights a class node in the package tree and opens
     * its parent package folders.
     *
     * @param {string} className Full dotted class name.
     */
    selectClassNode(className) {
      const node = this.__fileNodeMap.get(className);
      if (!node) return;

      this.setWelcomeSelected(false);
      this.__selectedPackage = null;

      const parts = className.split(".");
      for (let i = 1; i < parts.length; i++) {
        const pkgPath = parts.slice(0, i).join(".");
        const folder = this.__folderNodeMap.get(pkgPath);
        if (folder) {
          folder.setOpen(true);
        }
      }
      this.__suppressTreeEvents = true;
      try {
        this.__tree.setSelection([node]);
      } finally {
        this.__suppressTreeEvents = false;
      }
    },

    /**
     * Programmatically highlights a package folder node (such as `"ville.ui"`),
     * opening ancestor folders and optionally opening the folder itself.
     *
     * @param {string} pkgPath Full dotted package path (e.g. `"ville.ui"`).
     * @param {{ preserveOpenState?: boolean }} [options] Optional tree-expansion behavior.
     */
    selectPackageNode(pkgPath, options = {}) {
      const folder = this.__folderNodeMap.get(pkgPath);
      if (!folder) return;

      this.setWelcomeSelected(false);
      this.__selectedPackage = pkgPath;

      const parts = pkgPath.split(".");
      for (let i = 1; i < parts.length; i++) {
        const ancestorPath = parts.slice(0, i).join(".");
        const ancestorFolder = this.__folderNodeMap.get(ancestorPath);
        if (ancestorFolder) {
          ancestorFolder.setOpen(true);
        }
      }
      if (!options.preserveOpenState) {
        folder.setOpen(true);
      }
      this.__suppressTreeEvents = true;
      try {
        this.__tree.setSelection([folder]);
      } finally {
        this.__suppressTreeEvents = false;
      }
    },

    /**
     * Returns the currently selected package folder path, or `null`.
     *
     * @returns {string|null}
     */
    getSelectedPackage() {
      return this.__selectedPackage;
    },

    /**
     * Expands every package folder in the navigation tree.
     */
    expandAll() {
      if (this.__tree) {
        this.__tree.expandAll();
      }
    },

    /**
     * Collapses all package folders underneath the root `ville` namespace,
     * keeping `ville` open so its top-level subpackages remain visible.
     */
    collapseToTopLevel() {
      const root = this.__tree ? this.__tree.getRoot() : null;
      if (!root) return;
      root.setOpen(true);
      for (const [pkgPath, folder] of this.__folderNodeMap.entries()) {
        if (pkgPath !== "ville" && folder !== root) {
          folder.setOpen(false);
        }
      }
    },

    getTree() {
      return this.__tree;
    },

    getSearchInput() {
      return this.__searchInput;
    }
  }
});
