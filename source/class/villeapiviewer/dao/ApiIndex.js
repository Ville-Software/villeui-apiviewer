/**
 * Data Access Object & Metadata Registry for the Ville UI API Viewer
 * (`villeapiviewer.dao.ApiIndex`).
 *
 * Holds the introspected API dictionary across all Path B classes, mixins,
 * interfaces, and themes in `@villeui/core`, resolving inheritance chains,
 * direct subclasses, mixin inclusions, interface implementations, and
 * Qooxdoo v7.9 equivalents (`QX7_TO_VILLEUI_CLASS_MAP.json`).
 */
qx.Class.define("villeapiviewer.dao.ApiIndex", {
  extend: qx.core.Object,

  construct(rawIndexData) {
    super();
    const data =
      rawIndexData ||
      (typeof globalThis !== "undefined" && globalThis.__VILLE_API_INDEX__) ||
      { classes: {}, qxMap: {} };
    this.__classes = data.classes || {};
    this.__qxMap = data.qxMap || {};
    this.__uiGallery = data.uiGallery || { categories: [], icons: {}, components: [] };
    this.__classNames = Object.keys(this.__classes).sort();
  },

  statics: {
    __instance: null,

    /**
     * Returns the singleton `ApiIndex` instance.
     *
     * @param {Object} [rawIndexData] Optional index payload to initialize or replace.
     * @returns {villeapiviewer.dao.ApiIndex}
     */
    getInstance(rawIndexData) {
      if (rawIndexData || !this.__instance) {
        this.__instance = new villeapiviewer.dao.ApiIndex(rawIndexData);
      }
      return this.__instance;
    }
  },

  members: {
    /** @type {Object<string, Object>} @private */
    __classes: null,

    /** @type {Object<string, string>} @private */
    __qxMap: null,

    /** @type {Object} @private */
    __uiGallery: null,

    /** @type {string[]} @private */
    __classNames: null,

    /**
     * Returns the curated `ville.ui` components gallery metadata (`categories`, `icons`, `components`).
     *
     * @returns {{ categories: Array<Object>, icons: Object<string, string>, components: Array<Object> }}
     */
    getUiGallery() {
      return this.__uiGallery || { categories: [], icons: {}, components: [] };
    },

    /**
     * Total number of indexed Path B definitions.
     *
     * @returns {number}
     */
    getClassCount() {
      return this.__classNames.length;
    },

    /**
     * Sorted list of all indexed class/mixin/interface/theme names.
     *
     * @returns {string[]}
     */
    getClassNames() {
      return this.__classNames.slice();
    },

    /**
     * Returns the full descriptor for a single class, mixin, interface, or theme.
     *
     * @param {string} className Full dotted name (e.g. `"ville.ui.table.Table"`).
     * @returns {Object|null}
     */
    getClassInfo(className) {
      if (!className) return null;
      const normalized = String(className).replace(/^#/, "").trim();
      if (this.__classes[normalized]) {
        return this.__classes[normalized];
      }
      if (this.__qxMap[normalized] && this.__classes[this.__qxMap[normalized]]) {
        return this.__classes[this.__qxMap[normalized]];
      }
      return null;
    },

    /**
     * Computes the ordered ancestor chain from root (`ville.core.Object`) down to `className`.
     *
     * @param {string} className Full dotted name.
     * @returns {string[]}
     */
    getSuperchain(className) {
      const info = this.getClassInfo(className);
      if (!info) return [];
      const chain = [info.name];
      const seen = new Set([info.name]);
      let curr = info.extends;
      while (curr && !seen.has(curr)) {
        seen.add(curr);
        chain.unshift(curr);
        const parentInfo = this.__classes[curr];
        curr = parentInfo ? parentInfo.extends : null;
      }
      return chain;
    },

    /**
     * Collects properties for `className`, optionally merging inherited properties
     * from superclasses and included mixins (just like Qooxdoo's "Inherited" toggle).
     *
     * @param {string} className Full dotted name.
     * @param {boolean} [includeInherited=false] Whether to include superclass & mixin properties.
     * @returns {Array<Object>}
     */
    getAllPropertiesFor(className, includeInherited = false) {
      const info = this.getClassInfo(className);
      if (!info) return [];
      if (!includeInherited) {
        return (info.properties || []).map((p) =>
          Object.assign({}, p, { definedIn: info.name, inherited: false })
        );
      }

      const byName = new Map();
      const chain = this.getSuperchain(className);
      for (const ancestorName of chain) {
        const anc = this.__classes[ancestorName];
        if (!anc) continue;
        const isSelf = ancestorName === info.name;
        for (const incName of anc.include || []) {
          const mix = this.__classes[incName];
          if (mix && mix.properties) {
            for (const p of mix.properties) {
              byName.set(
                p.name,
                Object.assign({}, p, {
                  definedIn: incName,
                  inherited: true
                })
              );
            }
          }
        }
        for (const p of anc.properties || []) {
          byName.set(
            p.name,
            Object.assign({}, p, {
              definedIn: ancestorName,
              inherited: !isSelf
            })
          );
        }
      }
      return Array.from(byName.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    },

    /**
     * Collects events for `className`, optionally merging inherited events.
     *
     * @param {string} className Full dotted name.
     * @param {boolean} [includeInherited=false] Whether to include superclass & mixin events.
     * @returns {Array<Object>}
     */
    getAllEventsFor(className, includeInherited = false) {
      const info = this.getClassInfo(className);
      if (!info) return [];
      if (!includeInherited) {
        return (info.events || []).map((ev) =>
          Object.assign({}, ev, { definedIn: info.name, inherited: false })
        );
      }

      const byName = new Map();
      const chain = this.getSuperchain(className);
      for (const ancestorName of chain) {
        const anc = this.__classes[ancestorName];
        if (!anc) continue;
        const isSelf = ancestorName === info.name;
        for (const incName of anc.include || []) {
          const mix = this.__classes[incName];
          if (mix && mix.events) {
            for (const ev of mix.events) {
              byName.set(
                ev.name,
                Object.assign({}, ev, {
                  definedIn: incName,
                  inherited: true
                })
              );
            }
          }
        }
        for (const ev of anc.events || []) {
          byName.set(
            ev.name,
            Object.assign({}, ev, {
              definedIn: ancestorName,
              inherited: !isSelf
            })
          );
        }
      }
      return Array.from(byName.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    },

    /**
     * Collects member methods for `className`, filtering protected (`_`) methods
     * and optionally merging inherited methods from superclasses and mixins.
     *
     * @param {string} className Full dotted name.
     * @param {boolean} [includeInherited=false] Include superclass & mixin methods.
     * @param {boolean} [includeProtected=false] Include protected (`_method`) members.
     * @returns {Array<Object>}
     */
    getAllMethodsFor(className, includeInherited = false, includeProtected = false) {
      const info = this.getClassInfo(className);
      if (!info) return [];

      const filterFn = (m) => {
        if (m.name.startsWith("__")) return false;
        if (m.name.startsWith("_") && !includeProtected) return false;
        return true;
      };

      if (!includeInherited) {
        return (info.methods || [])
          .filter(filterFn)
          .map((m) =>
            Object.assign({}, m, { definedIn: info.name, inherited: false })
          )
          .sort((a, b) => a.name.localeCompare(b.name));
      }

      const byName = new Map();
      const chain = this.getSuperchain(className);
      for (const ancestorName of chain) {
        const anc = this.__classes[ancestorName];
        if (!anc) continue;
        const isSelf = ancestorName === info.name;
        for (const incName of anc.include || []) {
          const mix = this.__classes[incName];
          if (mix && mix.methods) {
            for (const m of mix.methods) {
              if (!filterFn(m)) continue;
              byName.set(
                m.name,
                Object.assign({}, m, {
                  definedIn: incName,
                  inherited: true
                })
              );
            }
          }
        }
        for (const m of anc.methods || []) {
          if (!filterFn(m)) continue;
          const prev = byName.get(m.name);
          byName.set(
            m.name,
            Object.assign({}, m, {
              definedIn: ancestorName,
              inherited: !isSelf,
              overrides: prev ? prev.definedIn : m.overrides || null
            })
          );
        }
      }
      return Array.from(byName.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    },

    /**
     * Builds the hierarchical package tree (`ville -> core, data, dom, html, io, locale, native, theme, ui -> ...`)
     * used by `villeapiviewer.ui.PackageTree`.
     *
     * @returns {Object} Root tree node `{ name: "ville", fullPackage: "ville", subpackages: {}, classes: [] }`.
     */
    getPackageTree() {
      const root = {
        name: "ville",
        fullPackage: "ville",
        subpackages: {},
        classes: [],
        totalCount: 0
      };

      for (const clsName of this.__classNames) {
        const info = this.__classes[clsName];
        const parts = clsName.split(".");
        let curr = root;
        curr.totalCount++;
        for (let i = 1; i < parts.length - 1; i++) {
          const seg = parts[i];
          const pkgPath = parts.slice(0, i + 1).join(".");
          if (!curr.subpackages[seg]) {
            curr.subpackages[seg] = {
              name: seg,
              fullPackage: pkgPath,
              subpackages: {},
              classes: [],
              totalCount: 0
            };
          }
          curr = curr.subpackages[seg];
          curr.totalCount++;
        }
        curr.classes.push(info);
      }

      return root;
    },

    /**
     * Searches classes by class name, Qooxdoo v7.9 equivalent (`qx.*`), description,
     * property names, method names, or event names.
     *
     * @param {string} query Search string.
     * @returns {Array<Object>} Matching class descriptors with match reason.
     */
    search(query) {
      const q = String(query || "").trim().toLowerCase();
      if (!q) return [];
      const results = [];

      for (const clsName of this.__classNames) {
        const info = this.__classes[clsName];
        const nameLower = clsName.toLowerCase();
        const qxLower = (info.qxEquivalent || "").toLowerCase();
        const descLower = (info.description || "").toLowerCase();

        let score = 0;
        let matchHint = "";

        if (nameLower === q || info.shortName.toLowerCase() === q) {
          score = 100;
          matchHint = "Exact class match";
        } else if (qxLower && qxLower.includes(q)) {
          score = 95;
          matchHint = `Qooxdoo v7.9 alias: ${info.qxEquivalent}`;
        } else if (nameLower.includes(q)) {
          score = 85;
          matchHint = `Package: ${info.packageName}`;
        } else {
          const propHit = (info.properties || []).find((p) =>
            p.name.toLowerCase().includes(q)
          );
          const methodHit = (info.methods || []).find((m) =>
            m.name.toLowerCase().includes(q)
          );
          const eventHit = (info.events || []).find((ev) =>
            ev.name.toLowerCase().includes(q)
          );
          if (propHit) {
            score = 70;
            matchHint = `Property: ${propHit.name}`;
          } else if (methodHit) {
            score = 65;
            matchHint = `Method: ${methodHit.name}()`;
          } else if (eventHit) {
            score = 60;
            matchHint = `Event: "${eventHit.name}"`;
          } else if (descLower.includes(q)) {
            score = 40;
            matchHint = "Description match";
          }
        }

        if (score > 0) {
          results.push({
            className: clsName,
            shortName: info.shortName,
            type: info.type,
            qxEquivalent: info.qxEquivalent,
            score,
            matchHint
          });
        }
      }

      return results.sort(
        (a, b) => b.score - a.score || a.className.localeCompare(b.className)
      );
    }
  }
});
