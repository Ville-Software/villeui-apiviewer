/**
 * Main Class Documentation Panel for the Ville UI API Viewer (`villeapiviewer.ui.ClassViewer`).
 *
 * Uses `ville` theme CSS custom properties across both Light and Dark color schemes.
 */
qx.Class.define("villeapiviewer.ui.ClassViewer", {
  extend: ville.ui.layout.VStack,

  events: {
    /** Fired when the user clicks an ancestor, subclass, mixin, or interface link (`data`: className). */
    navigateClass: "qx.event.type.Data",

    /** Fired when the user navigates to a package overview page (e.g. `"ville.ui"`). */
    navigatePackage: "qx.event.type.Data"
  },

  properties: {
    /** Currently displayed class name (e.g. `"ville.ui.table.Table"`). */
    currentClass: {
      check: "String",
      nullable: true,
      init: null,
      apply: "_applyCurrentClass",
      event: "changeCurrentClass"
    },

    /** Currently displayed package landing page (e.g. `"ville.ui"`), or `null`. */
    currentPackage: {
      check: "String",
      nullable: true,
      init: null,
      event: "changeCurrentPackage"
    },

    /** Whether inherited properties, events, and methods are merged into the view. */
    showInherited: {
      check: "Boolean",
      init: false,
      apply: "_applyViewFilters",
      event: "changeShowInherited"
    },

    /** Whether protected (`_method`) members are shown in the Methods section. */
    showProtected: {
      check: "Boolean",
      init: false,
      apply: "_applyViewFilters",
      event: "changeShowProtected"
    }
  },

  construct(apiIndex) {
    super({ gap: "md" });
    this.__apiIndex = apiIndex || villeapiviewer.dao.ApiIndex.getInstance();
    this.addClass("ville-apiviewer-main");
  },

  members: {
    /** @type {villeapiviewer.dao.ApiIndex} @private */
    __apiIndex: null,

    /** @type {string} @private */
    __uiCategoryFilter: "all",

    /** @type {string} @private */
    __uiQueryFilter: "",

    /** @type {ville.ui.core.Box|null} @private */
    __uiCatalogBox: null,

    /** @type {ville.ui.core.Box|null} @private */
    __uiCatBar: null,

    /** @type {ville.ui.typography.Text|null} @private */
    __uiFilterStatus: null,

    _applyCurrentClass(value) {
      if (value) {
        this.setCurrentPackage(null);
        this.renderClassView();
      }
    },

    _escapeHtml(text) {
      return String(text ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },

    _applyViewFilters() {
      if (this.getCurrentClass()) {
        this.renderClassView();
      }
    },

    _createClassLink(targetClassName, label) {
      const link = new ville.ui.navigation.Anchor(
        label || targetClassName,
        "a"
      );
      link.setHref(`#${targetClassName}`);
      link.addClass("ville-apiviewer-class-link");
      link.addListener("click", () => {
        this.fireDataEvent("navigateClass", targetClassName);
      });
      return link;
    },

    /**
     * Escapes HTML and converts inline JSDoc Markdown (`code`, **bold**) to clean HTML.
     *
     * @param {string} text Raw inline text.
     * @returns {string} Safe formatted HTML.
     * @protected
     */
    _formatInlineDoc(text) {
      const escaped = String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const codeTokens = [];
      const withPlaceholders = escaped.replace(/`([^`]+)`/g, (_m, code) => {
        const idx = codeTokens.length;
        codeTokens.push(`<code class="ville-apiviewer-inline-code">${code}</code>`);
        return `\u0000CODE${idx}\u0000`;
      });
      const withBold = withPlaceholders.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      return withBold.replace(/\u0000CODE(\d+)\u0000/g, (_m, i) => codeTokens[Number(i)] || "");
    },

    /**
     * Renders a multi-line JSDoc description into structured `<p>`, `<ul>`, and `<ol>` HTML.
     *
     * @param {string} rawText Raw JSDoc prose.
     * @returns {string} Structured HTML string.
     * @protected
     */
    _formatDocHtml(rawText) {
      const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
      const blocks = [];
      let paraLines = [];
      let listType = null;
      let listItems = [];

      const flushPara = () => {
        if (paraLines.length > 0) {
          blocks.push(`<p>${this._formatInlineDoc(paraLines.join(" "))}</p>`);
          paraLines = [];
        }
      };

      const flushList = () => {
        if (listItems.length > 0 && listType) {
          const itemsHtml = listItems
            .map((item) => `<li>${this._formatInlineDoc(item)}</li>`)
            .join("");
          blocks.push(`<${listType}>${itemsHtml}</${listType}>`);
          listItems = [];
          listType = null;
        }
      };

      for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          flushPara();
          flushList();
          continue;
        }

        const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
        const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);

        if (ulMatch) {
          flushPara();
          if (listType && listType !== "ul") flushList();
          listType = "ul";
          listItems.push(ulMatch[1]);
        } else if (olMatch) {
          flushPara();
          if (listType && listType !== "ol") flushList();
          listType = "ol";
          listItems.push(olMatch[1]);
        } else if (listType && listItems.length > 0) {
          listItems[listItems.length - 1] += " " + trimmed;
        } else {
          paraLines.push(trimmed);
        }
      }

      flushPara();
      flushList();
      return blocks.join("");
    },

    /**
     * Creates a styled `72ch` JSDoc prose container.
     *
     * @param {string} rawText Raw JSDoc description.
     * @param {string} [extraClass] Optional extra CSS class.
     * @returns {ville.ui.core.Box}
     * @protected
     */
    _createDocBlock(rawText, extraClass) {
      const box = new ville.ui.core.Box("div");
      box.addClass(
        extraClass ? `ville-apiviewer-prose ${extraClass}` : "ville-apiviewer-prose"
      );
      box.getContentElement().setAttribute("html", this._formatDocHtml(rawText));
      return box;
    },

    renderWelcomeView() {
      this.setCurrentPackage(null);
      this.removeAll();
      const totalCount = this.__apiIndex.getClassCount();
      const allNames = this.__apiIndex.getClassNames();
      const kernelCount = allNames.filter((n) => {
        const info = this.__apiIndex.getClassInfo(n);
        return info && info.type === "kernel";
      }).length;
      const pathBCount = totalCount - kernelCount;
      const uiCount = (this.__apiIndex.getUiGallery().components || []).length;

      // 1. Developer Welcome Card (Chris / SQville)
      const heroPaper = new ville.ui.core.Paper();
      heroPaper.addClass("ville-apiviewer-card ville-apiviewer-welcome-hero");

      const heroTop = new ville.ui.layout.HGroup({ gap: "sm", align: "center" });
      heroTop.setStyles({ "flex-wrap": "wrap" });
      const heroLogo = new ville.ui.basic.Image("./assets/villeui_logo.svg", "Ville UI Logo", 32, 32);
      heroLogo.setStyles({ flexShrink: "0" });
      const heroTitle = new ville.ui.typography.Title(1, "Welcome to Ville UI");
      const heroBadge = new ville.ui.form.Tag(`v1.0.0 Guadalupe · ${totalCount} Definitions`);
      heroBadge.addClass("ville-apiviewer-type-badge ville-apiviewer-type-badge--class");
      heroTop.add(heroLogo, heroTitle, heroBadge);

      const devNote = new ville.ui.core.Box("div");
      devNote.addClass("ville-apiviewer-prose ville-apiviewer-welcome-note");
      devNote.getContentElement().setAttribute(
        "html",
        `<p>Hey there — thanks for stopping by to explore the <strong>Ville UI API Viewer</strong>. ` +
          `I'm <strong>Chris (SQville)</strong>, and I built Ville UI to bring the structured OOP widget ergonomics of classic Qooxdoo ` +
          `into modern, zero-compiler ES2025 JavaScript and semantic HTML5. Whether you are evaluating Ville UI for a new application, ` +
          `migrating from Qooxdoo v7, or diving into the widget hierarchy, you can inspect every class, mixin, interface, theme, and kernel primitive right here.</p>` +
          `<p class="ville-apiviewer-welcome-sig">— Chris (SQville)</p>`
      );

      const heroActions = new ville.ui.core.Box("div");
      heroActions.addClass("ville-apiviewer-welcome-actions");
      const browseUiLink = new ville.ui.core.Box("a");
      browseUiLink.addClass("ville-apiviewer-welcome-cta");
      browseUiLink.getContentElement().setAttributes({
        href: "#ville.ui",
        html: `<span>Browse ${uiCount > 0 ? `${uiCount} ` : ""}UI Components →</span>`
      });
      browseUiLink.addListener("click", (e) => {
        const nativeEvt = e && typeof e.getNativeEvent === "function" ? e.getNativeEvent() : e;
        if (nativeEvt && (nativeEvt.metaKey || nativeEvt.ctrlKey || nativeEvt.shiftKey || nativeEvt.altKey)) {
          return;
        }
        if (nativeEvt && typeof nativeEvt.preventDefault === "function") {
          nativeEvt.preventDefault();
        }
        this.fireDataEvent("navigatePackage", "ville.ui");
      });
      heroActions.add(browseUiLink);

      heroPaper.add(heroTop, devNote, heroActions);
      this.add(heroPaper);

      // 2. Mini-Bento Box of Ville UI Features (inspired by the MindMap static site)
      const bentoSection = new ville.ui.core.Box("section");
      bentoSection.addClass("ville-apiviewer-welcome-bento-wrap");

      const bentoHeading = new ville.ui.typography.Title(3, "Ville UI at a Glance");
      bentoHeading.addClass("ville-apiviewer-welcome-subhead");
      bentoSection.add(bentoHeading);

      const bentoGrid = new ville.ui.core.Box("div");
      bentoGrid.addClass("ville-apiviewer-bento-grid");

      const bentoTiles = [
        {
          tag: "Core OOP",
          title: "Pure ES2025 Classes & Kernel",
          desc: "Single inheritance, mixins, interfaces, and typed properties—zero-build drop-in ready or tree-shakeable ESM for Vite & Turbopack.",
          target: "ville.Class",
          featured: true
        },
        {
          tag: "HTML5",
          title: "Semantic DOM & Popover API",
          desc: "Native <dialog>, popover, and accessible HTML5 elements styled cleanly with CSS custom properties.",
          target: "ville.ui.overlay.Modal"
        },
        {
          tag: "Theming",
          title: "8 Live Light/Dark Themes",
          desc: "Hot-swap Ville, Clean, Fluent 2, Carbon, MUI, Mantine, Shadcn, and Graphite at runtime.",
          target: "ville.ui.theme.manager.Meta"
        },
        {
          tag: "Data",
          title: "Reactive Properties & Binding",
          desc: "Observable arrays, single-value property binding, and Fetch stores that keep views in sync.",
          target: "ville.data.store.Fetch"
        },
        {
          tag: "Enterprise",
          title: "Virtual Data Table",
          desc: "Virtualized rows, column sorting, custom cell renderers, and desktop-grade keyboard navigation.",
          target: "ville.ui.table.Table"
        },
        {
          tag: "Migration",
          title: "Qooxdoo v7 → Ville UI Bridge",
          desc: "Familiar qx.* class patterns, namespaces, and built-in v7.9 alias resolution for smooth upgrades.",
          target: "ville.locale.Manager"
        }
      ];

      for (const tile of bentoTiles) {
        const card = new ville.ui.core.Box("button");
        card.addClass(
          tile.featured
            ? "ville-apiviewer-bento-tile ville-apiviewer-bento-tile--featured"
            : "ville-apiviewer-bento-tile"
        );
        card.getContentElement().setAttributes({
          type: "button",
          "data-target-class": tile.target,
          html:
            `<span class="ville-apiviewer-bento-tag">${tile.tag}</span>` +
            `<strong class="ville-apiviewer-bento-title">${tile.title}</strong>` +
            `<span class="ville-apiviewer-bento-desc">${this._formatInlineDoc(tile.desc)}</span>` +
            `<span class="ville-apiviewer-bento-link">Inspect ${tile.target} →</span>`
        });
        card.addListener("click", () => {
          this.fireDataEvent("navigateClass", tile.target);
        });
        bentoGrid.add(card);
      }

      bentoSection.add(bentoGrid);
      this.add(bentoSection);

      // 3. API Viewer Application Features List
      const featuresPaper = new ville.ui.core.Paper();
      featuresPaper.addClass("ville-apiviewer-card ville-apiviewer-welcome-features");

      const featuresTitle = new ville.ui.typography.Title(3, "API Viewer Features");
      const featuresList = new ville.ui.core.Box("div");
      featuresList.addClass("ville-apiviewer-welcome-feature-list");
      featuresList.getContentElement().setAttribute(
        "html",
        `<ul>` +
          `<li><strong>Instant Search &amp; qx.* Aliases:</strong> Filter across all ${totalCount} indexed definitions (${pathBCount} classes, mixins, interfaces, and themes plus ${kernelCount} kernel primitives), Qooxdoo v7.9 aliases, properties, methods, and events.</li>` +
          `<li><strong>Hierarchical Package Explorer:</strong> Browse all 12 <code>ville.*</code> namespaces with semantic type icons and one-click Expand / Collapse controls in the sidebar.</li>` +
          `<li><strong>Inherited &amp; Protected Views:</strong> Toggle <strong>Inherited</strong> in the toolbar to merge superclass and mixin members with origin links, or toggle <strong>Protected</strong> to inspect <code>_protected</code> subclass hooks.</li>` +
          `<li><strong>Icon &amp; Visibility Key:</strong> Open <strong>Key</strong> in the top bar anytime for a quick reference to every file icon and visibility badge.</li>` +
          `<li><strong>Resizable Workspace &amp; Deep-Linking:</strong> Drag the SplitPane divider to resize the sidebar, toggle Light/Dark mode (persisted in <code>localStorage</code>), and share direct <code>#className</code> URLs.</li>` +
        `</ul>`
      );

      featuresPaper.add(featuresTitle, featuresList);
      this.add(featuresPaper);
    },

    /**
     * Renders the visual `ville.ui` Components Gallery shown when the `ui` folder is selected
     * or when deep-linking directly to `#ville.ui`.
     */
    renderUiComponentsView() {
      this.setCurrentPackage("ville.ui");
      this.removeAll();
      this.__uiCategoryFilter = "all";
      this.__uiQueryFilter = "";

      const gallery = this.__apiIndex.getUiGallery();
      const categories = gallery.categories || [];
      const components = gallery.components || [];

      // 1. Welcome & Filter Header Card
      const heroPaper = new ville.ui.core.Paper();
      heroPaper.addClass("ville-apiviewer-card ville-apiviewer-ui-hero");

      const heroTop = new ville.ui.layout.HGroup({ gap: "sm", align: "center" });
      heroTop.setStyles({ "flex-wrap": "wrap" });
      const heroLogo = new ville.ui.basic.Image("./assets/villeui_logo.svg", "Ville UI Logo", 30, 30);
      heroLogo.setStyles({ flexShrink: "0" });
      const heroTitle = new ville.ui.typography.Title(1, "Ville UI Components");
      const countTag = new ville.ui.form.Tag(`${components.length} Components`);
      countTag.addClass("ville-apiviewer-type-badge ville-apiviewer-type-badge--class");
      heroTop.add(heroLogo, heroTitle, countTag);

      const introNote = new ville.ui.core.Box("div");
      introNote.addClass("ville-apiviewer-prose ville-apiviewer-welcome-note");
      introNote.getContentElement().setAttribute(
        "html",
        `<p>Welcome to the <strong>Ville UI component catalog</strong>. Every widget below renders clean, semantic HTML5 ` +
          `with zero wrapper bloat and adapts seamlessly across all 8 light and dark themes. ` +
          `Browse by common name, filter by category or keyword, and select any card to open its full API reference.</p>`
      );

      // Filter input + Category pills
      const controlsWrap = new ville.ui.core.Box("div");
      controlsWrap.addClass("ville-apiviewer-ui-controls");

      const filterRow = new ville.ui.core.Box("div");
      filterRow.addClass("ville-apiviewer-ui-filter-row");

      const filterInput = new ville.ui.form.TextField("");
      filterInput.addClass("ville-apiviewer-ui-filter-input");
      filterInput.setPlaceholder(`Search ${components.length} UI components by name or description...`);
      filterInput.addListener("input", (e) => {
        const val = e && typeof e.getData === "function" ? e.getData() : filterInput.getValue();
        this.__uiQueryFilter = String(val || "");
        this._renderUiCatalogGrid();
      });
      filterInput.addListener("changeValue", (e) => {
        this.__uiQueryFilter = String(e.getData() || "");
        this._renderUiCatalogGrid();
      });

      this.__uiFilterStatus = new ville.ui.typography.Text(`Showing all ${components.length} components`);
      this.__uiFilterStatus.addClass("ville-apiviewer-ui-filter-status");
      filterRow.add(filterInput, this.__uiFilterStatus);

      this.__uiCatBar = new ville.ui.core.Box("div");
      this.__uiCatBar.addClass("ville-apiviewer-cat-bar");
      this.__uiCatBar.getContentElement().setAttributes({
        role: "group",
        "aria-label": "Component categories"
      });
      this._renderUiCategoryBar(categories, components);
      this.__uiCatBar.addListener("click", (e) => {
        const nativeEvt = e && typeof e.getNativeEvent === "function" ? e.getNativeEvent() : e;
        const target = nativeEvt && nativeEvt.target;
        const btn = target && typeof target.closest === "function"
          ? target.closest("button[data-cat-id]")
          : null;
        if (!btn) return;
        const catId = btn.getAttribute("data-cat-id") || "all";
        if (catId !== this.__uiCategoryFilter) {
          this.__uiCategoryFilter = catId;
          this._renderUiCategoryBar(categories, components);
          this._renderUiCatalogGrid();
        }
      });

      controlsWrap.add(filterRow, this.__uiCatBar);
      heroPaper.add(heroTop, introNote, controlsWrap);
      this.add(heroPaper);

      // 2. Categorized Components Card Grid (single delegated click listener)
      this.__uiCatalogBox = new ville.ui.core.Box("div");
      this.__uiCatalogBox.addClass("ville-apiviewer-ui-catalog");
      this.__uiCatalogBox.addListener("click", (e) => {
        const nativeEvt = e && typeof e.getNativeEvent === "function" ? e.getNativeEvent() : e;
        if (nativeEvt && (nativeEvt.metaKey || nativeEvt.ctrlKey || nativeEvt.shiftKey || nativeEvt.altKey)) {
          return;
        }
        const target = nativeEvt && nativeEvt.target;
        const link = target && typeof target.closest === "function"
          ? target.closest("a[data-comp-class]")
          : null;
        if (!link) return;
        if (nativeEvt && typeof nativeEvt.preventDefault === "function") {
          nativeEvt.preventDefault();
        }
        const clsName = link.getAttribute("data-comp-class");
        if (clsName) {
          this.fireDataEvent("navigateClass", clsName);
        }
      });
      this._renderUiCatalogGrid();
      this.add(this.__uiCatalogBox);

      // 3. Footer note pointing power users to the expanded left tree
      const footerNote = new ville.ui.core.Box("div");
      footerNote.addClass("ville-apiviewer-ui-footer-note");
      footerNote.getContentElement().setAttribute(
        "html",
        `Looking for mixins, interfaces, sub-items (such as menu or toolbar items), or table cell renderers and editors? ` +
          `Expand the <code>ui</code> folder in the left package tree to inspect all definitions under <code>ville.ui</code>.`
      );
      this.add(footerNote);
    },

    _renderUiCategoryBar(categories, components) {
      if (!this.__uiCatBar) return;
      const counts = new Map();
      for (const comp of components) {
        counts.set(comp.category, (counts.get(comp.category) || 0) + 1);
      }

      const pills = [
        { id: "all", label: "All", count: components.length },
        ...categories.map((c) => ({
          id: c.id,
          label: c.label,
          count: counts.get(c.id) || 0
        }))
      ];

      const html = pills
        .map((p) => {
          const active = this.__uiCategoryFilter === p.id;
          return (
            `<button type="button" class="ville-apiviewer-cat-pill" data-cat-id="${this._escapeHtml(p.id)}" aria-pressed="${active ? "true" : "false"}">` +
              `<span>${this._escapeHtml(p.label)}</span>` +
              `<span class="ville-apiviewer-cat-count">${p.count}</span>` +
            `</button>`
          );
        })
        .join("");

      this.__uiCatBar.getContentElement().setAttribute("html", html);
      ville.ui.core.Widget.scheduleFlush();
    },

    _renderUiCatalogGrid() {
      if (!this.__uiCatalogBox) return;
      const gallery = this.__apiIndex.getUiGallery();
      const categories = gallery.categories || [];
      const icons = gallery.icons || {};
      const components = gallery.components || [];

      const q = String(this.__uiQueryFilter || "").trim().toLowerCase();
      const activeCat = this.__uiCategoryFilter || "all";

      const matches = components.filter((comp) => {
        if (activeCat !== "all" && comp.category !== activeCat) return false;
        if (!q) return true;
        return (
          comp.commonName.toLowerCase().includes(q) ||
          comp.description.toLowerCase().includes(q) ||
          comp.name.toLowerCase().includes(q)
        );
      });

      if (this.__uiFilterStatus) {
        if (matches.length === components.length) {
          this.__uiFilterStatus.setText(`Showing all ${components.length} components`);
        } else {
          this.__uiFilterStatus.setText(
            `Showing ${matches.length} of ${components.length} component${matches.length === 1 ? "" : "s"}`
          );
        }
      }

      if (matches.length === 0) {
        this.__uiCatalogBox.getContentElement().setAttribute(
          "html",
          `<div class="ville-apiviewer-ui-empty">No components match "${this._escapeHtml(this.__uiQueryFilter.trim())}". Try another keyword or switch back to <strong>All</strong>.</div>`
        );
        ville.ui.core.Widget.scheduleFlush();
        return;
      }

      const fallbackIcon =
        '<rect x="4" y="4" width="16" height="16" rx="3"/><line x1="8" y1="12" x2="16" y2="12"/>';

      const renderCard = (comp) => {
        const iconMarkup = icons[comp.icon] || fallbackIcon;
        const safeName = this._escapeHtml(comp.name);
        const safeCommon = this._escapeHtml(comp.commonName);
        const safeDesc = this._escapeHtml(comp.description);
        return (
          `<a class="ville-apiviewer-comp-link" href="#${safeName}" data-comp-class="${safeName}">` +
            `<article class="ville-apiviewer-comp-card">` +
              `<header class="ville-apiviewer-comp-head">` +
                `<span class="ville-apiviewer-comp-icon" aria-hidden="true">` +
                  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconMarkup}</svg>` +
                `</span>` +
                `<h3 class="ville-apiviewer-comp-name">${safeCommon}</h3>` +
              `</header>` +
              `<p class="ville-apiviewer-comp-desc">${safeDesc}</p>` +
            `</article>` +
          `</a>`
        );
      };

      const sectionsHtml = [];
      for (const cat of categories) {
        const groupItems = matches.filter((c) => c.category === cat.id);
        if (groupItems.length === 0) continue;
        sectionsHtml.push(
          `<section class="ville-apiviewer-ui-section" aria-label="${this._escapeHtml(cat.label)}">` +
            `<div class="ville-apiviewer-ui-section-head">` +
              `<h2 class="ville-apiviewer-ui-section-title">${this._escapeHtml(cat.label)}</h2>` +
              `<span class="ville-apiviewer-ui-section-count">${groupItems.length}</span>` +
            `</div>` +
            `<div class="ville-apiviewer-comp-grid">${groupItems.map(renderCard).join("")}</div>` +
          `</section>`
        );
      }

      this.__uiCatalogBox.getContentElement().setAttribute("html", sectionsHtml.join(""));
      ville.ui.core.Widget.scheduleFlush();
    },

    renderClassView() {
      const className = this.getCurrentClass();
      const info = className ? this.__apiIndex.getClassInfo(className) : null;

      if (!info) {
        this.renderWelcomeView();
        return;
      }

      this.removeAll();

      const includeInherited = this.getShowInherited();
      const includeProtected = this.getShowProtected();

      // 1. Class Header Banner
      const headerPaper = new ville.ui.core.Paper();
      headerPaper.addClass("ville-apiviewer-card ville-apiviewer-banner");

      const pkgLine = new ville.ui.typography.Text(`package ${info.packageName}`);
      pkgLine.addClass("ville-apiviewer-pkg-line");

      const titleRow = new ville.ui.layout.HGroup({ gap: "sm", align: "center" });
      const typeKind =
        info.type === "kernel" || info.type === "mixin" || info.type === "interface" || info.type === "theme"
          ? info.type
          : info.classType || "class";
      const typeLabelMap = {
        class: "Class",
        abstract: "Abstract Class",
        static: "Static Class",
        singleton: "Singleton",
        mixin: "Mixin",
        interface: "Interface",
        theme: "Theme",
        kernel: "Kernel"
      };
      const typeLabel = typeLabelMap[typeKind] || "Class";
      const typeTag = new ville.ui.form.Tag(typeLabel);
      typeTag.addClass(`ville-apiviewer-type-badge ville-apiviewer-type-badge--${typeKind}`);
      const classTitle = new ville.ui.typography.Title(1, info.name);
      titleRow.add(typeTag, classTitle);

      const metaBadgeRow = new ville.ui.layout.HGroup({ gap: "sm", align: "center" });
      metaBadgeRow.setStyles({ "margin-top": "0.5rem", "flex-wrap": "wrap" });
      metaBadgeRow.add(new ville.ui.form.Tag(`Source: ${info.sourcePath}`));

      if (info.qxEquivalent) {
        metaBadgeRow.add(
          new ville.ui.form.Tag(`Qooxdoo v7.9: ${info.qxEquivalent}`)
        );
      }
      if (info.appearanceSelector) {
        metaBadgeRow.add(
          new ville.ui.form.Tag(`Appearance: "${info.appearanceSelector}"`)
        );
      }
      if (info.semanticTag) {
        metaBadgeRow.add(
          new ville.ui.form.Tag(`HTML5 Vessel: <${info.semanticTag}>`)
        );
      }

      const descBlock = this._createDocBlock(
        info.description || `${typeLabel} ${info.name} in @villeui/core v1.0.0.`
      );

      headerPaper.add(pkgLine, titleRow, metaBadgeRow, descBlock);

      if (info.examples && info.examples.length > 0) {
        const exampleTitle = new ville.ui.typography.Title(4, "Example Usage (Pure ES2025 .js)");
        exampleTitle.setStyles({ "margin-top": "1rem", "margin-bottom": "0.35rem" });
        const preBox = new ville.ui.core.Box("pre");
        preBox.addClass("ville-apiviewer-code-block");
        preBox.getContentElement().add(new ville.html.Text(info.examples.join("\n\n")));
        headerPaper.add(exampleTitle, preBox);
      }

      this.add(headerPaper);

      // 2. Inheritance Hierarchy & Relationships Panel
      const hierarchyPaper = new ville.ui.core.Paper();
      hierarchyPaper.addClass("ville-apiviewer-card ville-apiviewer-hierarchy");
      hierarchyPaper.add(
        new ville.ui.typography.Title(3, "Inheritance Hierarchy & Relationships")
      );

      const superchain = this.__apiIndex.getSuperchain(info.name);
      if (superchain.length > 0 && (info.type === "class" || info.type === "kernel")) {
        const chainRow = new ville.ui.layout.HGroup({ gap: "xs", align: "center" });
        chainRow.setStyles({ "flex-wrap": "wrap", margin: "0.5rem 0" });
        const chainLabel = new ville.ui.typography.Text("Extends:");
        chainLabel.setStyles({ "font-weight": "600", "font-size": "0.85rem" });
        chainRow.add(chainLabel);

        for (let i = 0; i < superchain.length; i++) {
          const ancName = superchain[i];
          if (i > 0) {
            chainRow.add(new ville.ui.typography.Text("→"));
          }
          if (ancName === info.name) {
            chainRow.add(new ville.ui.form.Tag(ancName));
          } else {
            chainRow.add(this._createClassLink(ancName));
          }
        }
        hierarchyPaper.add(chainRow);
      }

      const addRelationRow = (label, classList) => {
        if (!classList || classList.length === 0) return;
        const row = new ville.ui.layout.HGroup({ gap: "xs", align: "center" });
        row.setStyles({ "flex-wrap": "wrap", margin: "0.35rem 0" });
        const lbl = new ville.ui.typography.Text(label);
        lbl.setStyles({ "font-weight": "600", "font-size": "0.85rem" });
        row.add(lbl);
        for (const target of classList) {
          row.add(this._createClassLink(target));
        }
        hierarchyPaper.add(row);
      };

      addRelationRow("Includes (Mixins):", info.include);
      addRelationRow("Implements (Interfaces):", info.implement);
      addRelationRow("Direct Subclasses:", info.childClasses);
      addRelationRow("Mixed Into:", info.mixedInto);
      addRelationRow("Implemented By:", info.implementedBy);

      this.add(hierarchyPaper);

      // 3. Constructor Section
      if (info.construct) {
        const ctorPaper = new ville.ui.core.Paper();
        ctorPaper.addClass("ville-apiviewer-card ville-apiviewer-section-constructor");

        const paramSig = (info.construct.params || [])
          .map((p) => (p.optional ? `[${p.name}]` : p.name))
          .join(", ");
        const ctorSigText = `new ${info.name}(${paramSig})`;

        const sigHeading = new ville.ui.typography.Title(3, "Constructor");
        const sigCode = new ville.ui.core.Box("code");
        sigCode.addClass("ville-apiviewer-sig-bar");
        sigCode.getContentElement().add(new ville.html.Text(ctorSigText));
        ctorPaper.add(sigHeading, sigCode);

        if (info.construct.description) {
          ctorPaper.add(this._createDocBlock(info.construct.description));
        }

        if (info.construct.params && info.construct.params.length > 0) {
          const rows = info.construct.params.map((p) => [
            p.name + (p.optional ? " (optional)" : ""),
            p.type || "any",
            p.defaultValue !== undefined && p.defaultValue !== null
              ? String(p.defaultValue)
              : "—",
            p.description || ""
          ]);
          const paramTable = new ville.ui.table.SimpleTable(
            ["Parameter", "Type", "Default", "Description"],
            rows
          );
          paramTable.setCompact(false);
          const paramWrap = new ville.ui.core.Box("div");
          paramWrap.addClass("ville-apiviewer-table-wrap");
          paramWrap.add(paramTable);
          ctorPaper.add(paramWrap);
        }

        this.add(ctorPaper);
      }

      // 4. Properties Section
      const props = this.__apiIndex.getAllPropertiesFor(info.name, includeInherited);
      if (props.length > 0) {
        const propsPaper = new ville.ui.core.Paper();
        propsPaper.addClass("ville-apiviewer-card ville-apiviewer-section-properties");

        propsPaper.add(
          new ville.ui.typography.Title(
            3,
            `Properties (${props.length}${includeInherited ? " · including inherited" : ""})`
          )
        );

        const propRows = props.map((p) => {
          const flags = [];
          if (p.nullable) flags.push("nullable");
          if (p.themeable) flags.push("themeable");
          if (p.refine) flags.push("refined");
          if (p.group) flags.push(`group: [${p.group.join(", ")}]`);
          if (p.inherited) flags.push(`inherited from ${p.definedIn}`);

          const cap = p.name.charAt(0).toUpperCase() + p.name.slice(1);
          const accessors =
            p.check === "Boolean"
              ? `get${cap}(), set${cap}(v), is${cap}(), toggle${cap}(), reset${cap}()`
              : `get${cap}(), set${cap}(v), reset${cap}()`;

          return [
            p.name,
            p.check || (p.group ? "Shorthand Group" : "any"),
            p.init !== undefined ? String(p.init) : "null",
            p.event || "—",
            flags.join(" · ") || "own",
            accessors
          ];
        });

        const propsTable = new ville.ui.table.SimpleTable(
          [
            "Property",
            "Check / Type",
            "Init Value",
            "Change Event",
            "Attributes & Origin",
            "Generated Accessors"
          ],
          propRows
        );
        propsTable.setCompact(false);
        const propsWrap = new ville.ui.core.Box("div");
        propsWrap.addClass("ville-apiviewer-table-wrap");
        propsWrap.add(propsTable);
        propsPaper.add(propsWrap);
        this.add(propsPaper);
      }

      // 5. Events Section
      const events = this.__apiIndex.getAllEventsFor(info.name, includeInherited);
      if (events.length > 0) {
        const eventsPaper = new ville.ui.core.Paper();
        eventsPaper.addClass("ville-apiviewer-card ville-apiviewer-section-events");

        eventsPaper.add(
          new ville.ui.typography.Title(
            3,
            `Events (${events.length}${includeInherited ? " · including inherited" : ""})`
          )
        );

        const eventRows = events.map((ev) => [
          ev.name,
          ev.type || "qx.event.type.Event",
          ev.inherited ? `Inherited from ${ev.definedIn}` : info.name,
          ev.description || ""
        ]);

        const eventsTable = new ville.ui.table.SimpleTable(
          ["Event Name", "Event Class", "Defined In", "Description"],
          eventRows
        );
        eventsTable.setCompact(false);
        const eventsWrap = new ville.ui.core.Box("div");
        eventsWrap.addClass("ville-apiviewer-table-wrap");
        eventsWrap.add(eventsTable);
        eventsPaper.add(eventsWrap);
        this.add(eventsPaper);
      }

      // 6. Methods Section
      const methods = this.__apiIndex.getAllMethodsFor(
        info.name,
        includeInherited,
        includeProtected
      );
      if (methods.length > 0) {
        const methodsPaper = new ville.ui.core.Paper();
        methodsPaper.addClass("ville-apiviewer-card ville-apiviewer-section-methods");

        methodsPaper.add(
          new ville.ui.typography.Title(
            3,
            `Methods (${methods.length}${includeInherited ? " · including inherited" : ""}${includeProtected ? " · including protected" : ""})`
          )
        );

        const methodList = new ville.ui.layout.VStack({ gap: "sm" });
        for (const m of methods) {
          const vis =
            m.visibility === "private"
              ? "private"
              : m.visibility === "protected"
              ? "protected"
              : "public";
          const cardClasses = [
            "ville-apiviewer-method-card",
            `ville-apiviewer-method-card--${vis}`
          ];
          if (m.inherited) cardClasses.push("ville-apiviewer-method-inherited");
          if (m.isDeprecated) cardClasses.push("ville-apiviewer-method-deprecated");

          const itemBox = new ville.ui.core.Box("div");
          itemBox.addClass(cardClasses.join(" "));

          const headRow = new ville.ui.layout.HGroup({ gap: "xs", align: "center" });
          headRow.setStyles({ "flex-wrap": "wrap" });

          const visTag = new ville.ui.form.Tag(vis);
          visTag.addClass(`ville-apiviewer-vis-badge ville-apiviewer-badge-${vis}`);
          headRow.add(visTag);

          const sigParams = (m.params || []).map((p) => p.name).join(", ");
          const retType = m.returnType || "void";
          const sigCode = new ville.ui.core.Box("code");
          sigCode.addClass("ville-apiviewer-method-sig");
          sigCode.getContentElement().add(new ville.html.Text(`${m.name}(${sigParams}) : ${retType}`));
          headRow.add(sigCode);

          if (m.isOverride || m.overrides) {
            const overrideTag = new ville.ui.form.Tag("@override");
            overrideTag.addClass("ville-apiviewer-vis-badge ville-apiviewer-badge-override");
            headRow.add(overrideTag);
          }
          if (m.isDeprecated) {
            const depTag = new ville.ui.form.Tag("@deprecated");
            depTag.addClass("ville-apiviewer-vis-badge ville-apiviewer-badge-deprecated");
            headRow.add(depTag);
          }
          if (m.inherited && m.definedIn) {
            const inhTag = new ville.ui.form.Tag("inherited");
            inhTag.addClass("ville-apiviewer-vis-badge ville-apiviewer-badge-inherited");
            headRow.add(inhTag, this._createClassLink(m.definedIn, `from ${m.definedIn}`));
          }

          itemBox.add(headRow);

          if (m.description) {
            itemBox.add(
              this._createDocBlock(m.description, "ville-apiviewer-prose--compact")
            );
          }

          methodList.add(itemBox);
        }

        methodsPaper.add(methodList);
        this.add(methodsPaper);
      }

      // 7. Statics Section
      if (info.statics && info.statics.length > 0) {
        const staticsPaper = new ville.ui.core.Paper();
        staticsPaper.addClass("ville-apiviewer-card ville-apiviewer-section-statics");

        const staticsHeader = new ville.ui.layout.HGroup({ gap: "xs", align: "center" });
        const staticTag = new ville.ui.form.Tag("static");
        staticTag.addClass("ville-apiviewer-vis-badge ville-apiviewer-badge-static");
        staticsHeader.add(
          new ville.ui.typography.Title(3, `Statics (${info.statics.length})`),
          staticTag
        );
        staticsPaper.add(staticsHeader);

        const staticRows = info.statics.map((st) => [
          `${info.shortName}.${st.name}`,
          st.kind === "method" ? `method(${(st.params || []).join(", ")})` : "constant",
          st.value !== undefined ? String(st.value) : "—",
          st.description || ""
        ]);

        const staticsTable = new ville.ui.table.SimpleTable(
          ["Static Member", "Kind", "Value", "Description"],
          staticRows
        );
        staticsTable.setCompact(false);
        const staticsWrap = new ville.ui.core.Box("div");
        staticsWrap.addClass("ville-apiviewer-table-wrap");
        staticsWrap.add(staticsTable);
        staticsPaper.add(staticsWrap);
        this.add(staticsPaper);
      }
    }
  }
});
