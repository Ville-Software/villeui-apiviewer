"use strict";
/**
 * tools/ui-components-catalog.js — Curated `ville.ui` Visual Components Catalog
 *
 * Supplies common names, plain-English descriptions, logical categories, and
 * representative 24x24 SVG icon markup emitted into `dist/apidata/api-index.json`
 * (`uiGallery`) so the API Viewer's `ui` package view renders a rich visual
 * directory without inflating `apiviewer.bundle.js`.
 */

const UI_COMPONENT_CATEGORIES = [
  { id: "actions", label: "Buttons & Actions" },
  { id: "forms", label: "Forms & Inputs" },
  { id: "layout", label: "Layout & Containers" },
  { id: "navigation", label: "Navigation & Menus" },
  { id: "overlays", label: "Overlays & Feedback" },
  { id: "data", label: "Data, Lists & Trees" },
  { id: "media", label: "Typography, Media & Indicators" }
];

/**
 * Representative 24x24 SVG icon paths (`fill="none" stroke="currentColor" stroke-width="1.8"`).
 * Each icon visually depicts the UI component it represents.
 */
const UI_COMPONENT_ICONS = {
  // Buttons & Actions
  button:
    '<rect x="3" y="7" width="18" height="10" rx="5"/><line x1="9" y1="12" x2="15" y2="12"/>',
  toggleButton:
    '<rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="8.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><line x1="12.5" y1="12" x2="17" y2="12"/>',
  actionIcon:
    '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
  toggleActionIcon:
    '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m12 8 1.25 2.6 2.85.4-2.05 2 .5 2.85L12 14.5l-2.55 1.35.5-2.85-2.05-2 2.85-.4Z"/>',
  buttonGroup:
    '<rect x="2.5" y="7.5" width="19" height="9" rx="3"/><line x1="9" y1="7.5" x2="9" y2="16.5"/><line x1="15" y1="7.5" x2="15" y2="16.5"/>',
  menuButton:
    '<rect x="3" y="7" width="18" height="10" rx="3.5"/><line x1="7" y1="12" x2="12" y2="12"/><path d="m15 11 1.75 2 1.75-2"/>',
  splitButton:
    '<rect x="3" y="7" width="18" height="10" rx="3.5"/><line x1="14" y1="7" x2="14" y2="17"/><line x1="6.5" y1="12" x2="11" y2="12"/><path d="m16.2 11 1.4 1.8 1.4-1.8"/>',
  fileButton:
    '<rect x="3" y="6.5" width="18" height="11" rx="3.5"/><path d="M12 14.5v-5"/><path d="m9.5 11.5 2.5-2.5 2.5 2.5"/>',
  hoverButton:
    '<rect x="3" y="6" width="14" height="9" rx="3"/><path d="m14 13 6 2.5-2.6 1-1 2.6Z"/>',
  repeatButton:
    '<path d="M17 4.5 20 7.5 17 10.5"/><path d="M4 11V9.5A2 2 0 0 1 6 7.5h14"/><path d="M7 19.5 4 16.5 7 13.5"/><path d="M20 13v1.5a2 2 0 0 1-2 2H4"/>',

  // Forms & Inputs
  form:
    '<rect x="4" y="3" width="16" height="18" rx="2.5"/><line x1="8" y1="7.5" x2="16" y2="7.5"/><line x1="8" y1="11.5" x2="16" y2="11.5"/><rect x="8" y="15" width="6" height="2.8" rx="1"/>',
  textField:
    '<rect x="3" y="7" width="18" height="10" rx="2.5"/><line x1="8" y1="9.5" x2="8" y2="14.5"/><line x1="6.5" y1="9.5" x2="9.5" y2="9.5"/><line x1="6.5" y1="14.5" x2="9.5" y2="14.5"/>',
  passwordField:
    '<rect x="3" y="7" width="18" height="10" rx="2.5"/><circle cx="7.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
  textArea:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="7" y1="8.5" x2="17" y2="8.5"/><line x1="7" y1="12" x2="15" y2="12"/><line x1="7" y1="15.5" x2="12" y2="15.5"/><path d="m18 15-3 3"/>',
  searchField:
    '<rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="9.2" cy="11.8" r="2.2"/><line x1="10.9" y1="13.5" x2="12.6" y2="15.2"/>',
  pinInput:
    '<rect x="2.5" y="7.5" width="4" height="9" rx="1.2"/><rect x="7.5" y="7.5" width="4" height="9" rx="1.2"/><rect x="12.5" y="7.5" width="4" height="9" rx="1.2"/><rect x="17.5" y="7.5" width="4" height="9" rx="1.2"/><circle cx="4.5" cy="12" r="0.9" fill="currentColor" stroke="none"/><circle cx="9.5" cy="12" r="0.9" fill="currentColor" stroke="none"/>',
  spinner:
    '<rect x="3" y="7" width="18" height="10" rx="2.5"/><line x1="15" y1="7" x2="15" y2="17"/><path d="m17 10.7 1.2-1.4 1.2 1.4"/><path d="m17 13.3 1.2 1.4 1.2-1.4"/><line x1="7" y1="12" x2="11.5" y2="12"/>',
  inputGroup:
    '<rect x="3" y="7" width="18" height="10" rx="2.5"/><line x1="9" y1="7" x2="9" y2="17"/><circle cx="6" cy="12" r="1.1" fill="currentColor" stroke="none"/><line x1="12" y1="12" x2="18" y2="12"/>',
  selectBox:
    '<rect x="3" y="4.5" width="18" height="6" rx="2"/><path d="m16.5 7 1.3 1.5 1.3-1.5"/><rect x="3" y="12.5" width="18" height="7" rx="2"/><line x1="6.5" y1="16" x2="14" y2="16"/>',
  nativeSelect:
    '<rect x="3" y="7" width="18" height="10" rx="2.5"/><line x1="7" y1="12" x2="12.5" y2="12"/><path d="m15.5 10.5 1.5-1.6 1.5 1.6"/><path d="m15.5 13.5 1.5 1.6 1.5-1.6"/>',
  checkedSelect:
    '<rect x="3" y="4.5" width="18" height="6" rx="2"/><path d="m16.5 7 1.3 1.5 1.3-1.5"/><rect x="3" y="12.5" width="18" height="7.5" rx="2"/><path d="m6.5 16.2 1.1 1.1 2.2-2.2"/><line x1="12" y1="16.2" x2="17.5" y2="16.2"/>',
  comboBox:
    '<rect x="3" y="5" width="18" height="7" rx="2"/><line x1="7" y1="7.2" x2="7" y2="9.8"/><path d="m16.2 7.8 1.5 1.6 1.5-1.6"/><line x1="5" y1="15.5" x2="15" y2="15.5"/><line x1="5" y1="18.8" x2="12" y2="18.8"/>',
  checkbox:
    '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="m8.5 12.2 2.4 2.4 4.8-5.1"/>',
  radio:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/>',
  radioGroup:
    '<circle cx="6.5" cy="7.5" r="3"/><circle cx="6.5" cy="7.5" r="1.2" fill="currentColor" stroke="none"/><line x1="12.5" y1="7.5" x2="20" y2="7.5"/><circle cx="6.5" cy="16.5" r="3"/><line x1="12.5" y1="16.5" x2="20" y2="16.5"/>',
  switch:
    '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="16.5" cy="12" r="3" fill="currentColor" stroke="none"/>',
  segmentedControl:
    '<rect x="2.5" y="7.5" width="19" height="9" rx="4.5"/><rect x="4" y="9" width="6.2" height="6" rx="3"/><line x1="13" y1="12" x2="15.2" y2="12"/><line x1="17.5" y1="12" x2="19.5" y2="12"/>',
  slider:
    '<line x1="3" y1="12" x2="11" y2="12"/><line x1="17" y1="12" x2="21" y2="12"/><circle cx="14" cy="12" r="3"/>',
  dateField:
    '<rect x="3" y="5" width="18" height="15" rx="2.5"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="6.5"/><line x1="16" y1="3" x2="16" y2="6.5"/><rect x="7.5" y="13" width="3" height="3" rx="0.6" fill="currentColor" stroke="none"/>',
  dateChooser:
    '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><line x1="8" y1="2.8" x2="8" y2="6"/><line x1="16" y1="2.8" x2="16" y2="6"/><circle cx="8" cy="13" r="0.9" fill="currentColor" stroke="none"/><circle cx="12" cy="13" r="0.9" fill="currentColor" stroke="none"/><circle cx="16" cy="13" r="0.9" fill="currentColor" stroke="none"/><circle cx="8" cy="16.8" r="0.9" fill="currentColor" stroke="none"/><rect x="10.8" y="15.5" width="2.5" height="2.5" rx="0.6"/>',
  colorSelector:
    '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H18a3 3 0 0 0 3-3c0-4.5-4-8.2-9-8.2Z"/><circle cx="8" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="11.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="9.5" r="1" fill="currentColor" stroke="none"/>',
  colorPopup:
    '<rect x="4" y="4" width="16" height="13" rx="2.5"/><circle cx="8.5" cy="10.5" r="2"/><circle cx="15.5" cy="10.5" r="2" fill="currentColor" stroke="none"/><path d="m10 17 2 3 2-3"/>',
  fileUpload:
    '<rect x="3" y="4" width="18" height="16" rx="3" stroke-dasharray="3 2"/><path d="M12 15.5V8.5"/><path d="m9 11.2 3-3 3 3"/>',
  fieldset:
    '<path d="M5.5 6H4a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 4 20h16a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 20 6h-5.5"/><line x1="7.5" y1="6" x2="12.5" y2="6"/><line x1="7" y1="11.5" x2="17" y2="11.5"/><line x1="7" y1="15.5" x2="14" y2="15.5"/>',
  formLabel:
    '<line x1="4" y1="7" x2="12" y2="7"/><rect x="4" y="10.5" width="16" height="7" rx="2"/>',
  fieldError:
    '<rect x="3" y="4.5" width="18" height="8" rx="2"/><circle cx="6.5" cy="17.5" r="2.5"/><line x1="6.5" y1="16.3" x2="6.5" y2="17.8"/><line x1="11.5" y1="17.5" x2="20" y2="17.5"/>',
  tag:
    '<rect x="3" y="7.5" width="18" height="9" rx="4.5"/><circle cx="7.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="m15.5 10.5 3 3m0-3-3 3"/>',
  validator:
    '<path d="M12 3 5 6v5.5c0 4.6 3 8.2 7 9.5 4-1.3 7-4.9 7-9.5V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',

  // Layout & Containers
  appShell:
    '<rect x="3" y="3.5" width="18" height="17" rx="2.5"/><line x1="3" y1="8.5" x2="21" y2="8.5"/><line x1="9" y1="8.5" x2="9" y2="20.5"/>',
  card:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="7" y1="14" x2="15" y2="14"/><line x1="7" y1="17" x2="12" y2="17"/>',
  paper:
    '<rect x="4" y="3.5" width="15" height="14" rx="2.5"/><path d="M7 20.5h11a2 2 0 0 0 2-2v-10"/>',
  box:
    '<rect x="4" y="4" width="16" height="16" rx="2.5" stroke-dasharray="3.5 2"/>',
  container:
    '<line x1="3.5" y1="4" x2="3.5" y2="20"/><line x1="20.5" y1="4" x2="20.5" y2="20"/><rect x="7" y="5" width="10" height="14" rx="2"/>',
  center:
    '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><rect x="9.2" y="9.2" width="5.6" height="5.6" rx="1.2"/>',
  vstack:
    '<rect x="4" y="3.5" width="16" height="4" rx="1.2"/><rect x="4" y="10" width="16" height="4" rx="1.2"/><rect x="4" y="16.5" width="16" height="4" rx="1.2"/>',
  hgroup:
    '<rect x="3.5" y="5" width="4" height="14" rx="1.2"/><rect x="10" y="5" width="4" height="14" rx="1.2"/><rect x="16.5" y="5" width="4" height="14" rx="1.2"/>',
  flex:
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="5.5" y="8" width="5" height="8" rx="1"/><rect x="12.5" y="8" width="6" height="8" rx="1"/>',
  grid:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  simpleGrid:
    '<rect x="3" y="4" width="5" height="6.5" rx="1.2"/><rect x="9.5" y="4" width="5" height="6.5" rx="1.2"/><rect x="16" y="4" width="5" height="6.5" rx="1.2"/><rect x="3" y="13.5" width="5" height="6.5" rx="1.2"/><rect x="9.5" y="13.5" width="5" height="6.5" rx="1.2"/><rect x="16" y="13.5" width="5" height="6.5" rx="1.2"/>',
  hbox:
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><line x1="12" y1="5" x2="12" y2="19"/>',
  vbox:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="3" y1="12" x2="21" y2="12"/>',
  dock:
    '<rect x="3" y="3.5" width="18" height="17" rx="2.5"/><line x1="3" y1="8" x2="21" y2="8"/><line x1="3" y1="16" x2="21" y2="16"/><line x1="9" y1="8" x2="9" y2="16"/>',
  flow:
    '<rect x="3" y="5.5" width="7" height="4.5" rx="1.5"/><rect x="12" y="5.5" width="9" height="4.5" rx="1.5"/><rect x="3" y="13.5" width="10" height="4.5" rx="1.5"/><rect x="15" y="13.5" width="6" height="4.5" rx="1.5"/>',
  canvas:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><rect x="6" y="7" width="6" height="5" rx="1"/><rect x="11" y="11" width="7" height="6" rx="1"/>',
  grow:
    '<path d="M15 4h5v5"/><path d="m14 10 6-6"/><path d="M9 20H4v-5"/><path d="m10 14-6 6"/>',
  composite:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><rect x="6.5" y="7.5" width="11" height="9" rx="1.5"/>',
  stack:
    '<path d="m12 4 8.5 4.5L12 13 3.5 8.5Z"/><path d="m3.5 13 8.5 4.5 8.5-4.5"/><path d="m3.5 17 8.5 4.5 8.5-4.5"/>',
  scroll:
    '<rect x="3.5" y="4" width="13" height="16" rx="2"/><line x1="20" y1="5" x2="20" y2="19" stroke-opacity="0.35"/><line x1="20" y1="7" x2="20" y2="13" stroke-width="2.4"/>',
  slideBar:
    '<path d="m5.5 9-3 3 3 3"/><path d="m18.5 9 3 3-3 3"/><rect x="8.5" y="7.5" width="7" height="9" rx="1.5"/>',
  splitPane:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="9.5" y1="10.5" x2="9.5" y2="13.5"/><line x1="14.5" y1="10.5" x2="14.5" y2="13.5"/>',
  resizer:
    '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M14 20.5 20.5 14"/><path d="M17.5 20.5 20.5 17.5"/>',
  divider:
    '<line x1="6" y1="7" x2="18" y2="7" stroke-opacity="0.4"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="6" y1="17" x2="18" y2="17" stroke-opacity="0.4"/>',
  spacer:
    '<line x1="4" y1="6" x2="4" y2="18"/><line x1="20" y1="6" x2="20" y2="18"/><line x1="7.5" y1="12" x2="16.5" y2="12"/><path d="m9.5 9.5-2.5 2.5 2.5 2.5"/><path d="m14.5 9.5 2.5 2.5-2.5 2.5"/>',

  // Navigation & Menus
  tabview:
    '<path d="M3 9V6.5A1.5 1.5 0 0 1 4.5 5H10l1.5 4"/><rect x="3" y="9" width="18" height="11" rx="2"/><line x1="14" y1="6.5" x2="19" y2="6.5"/>',
  navlink:
    '<rect x="3" y="7" width="18" height="10" rx="3"/><circle cx="7.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><line x1="11" y1="12" x2="17" y2="12"/>',
  anchor:
    '<path d="M10 13a4.5 4.5 0 0 0 6.4.4l2.2-2.2a4.5 4.5 0 0 0-6.4-6.4l-1.1 1.1"/><path d="M14 11a4.5 4.5 0 0 0-6.4-.4l-2.2 2.2a4.5 4.5 0 0 0 6.4 6.4l1.1-1.1"/>',
  breadcrumbs:
    '<line x1="3" y1="12" x2="6.5" y2="12"/><path d="m8.8 9.8 2.2 2.2-2.2 2.2"/><line x1="13" y1="12" x2="16" y2="12"/><path d="m18.3 9.8 2.2 2.2-2.2 2.2"/>',
  pagination:
    '<path d="m5.5 9.5-2.5 2.5 2.5 2.5"/><rect x="7.5" y="8.5" width="4" height="7" rx="1"/><rect x="13" y="8.5" width="4" height="7" rx="1"/><path d="m19 9.5 2.5 2.5-2.5 2.5"/>',
  stepper:
    '<circle cx="5.5" cy="12" r="2.3" fill="currentColor" stroke="none"/><line x1="8" y1="12" x2="10" y2="12"/><circle cx="12" cy="12" r="2.3"/><line x1="14.3" y1="12" x2="16.3" y2="12"/><circle cx="18.5" cy="12" r="2.3"/>',
  burger:
    '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
  menu:
    '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><line x1="8" y1="8.5" x2="16" y2="8.5"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="15.5" x2="13" y2="15.5"/>',
  toolbar:
    '<rect x="2.5" y="7.5" width="19" height="9" rx="2.5"/><rect x="5.5" y="10.2" width="3.5" height="3.6" rx="0.8"/><rect x="11" y="10.2" width="3.5" height="3.6" rx="0.8"/><line x1="17" y1="9.5" x2="17" y2="14.5"/>',
  menubar:
    '<rect x="3" y="4" width="18" height="5" rx="1.5"/><line x1="6" y1="6.5" x2="8.5" y2="6.5"/><line x1="11" y1="6.5" x2="13.5" y2="6.5"/><rect x="4" y="11" width="9" height="9" rx="1.8"/><line x1="6.5" y1="14.2" x2="10.5" y2="14.2"/><line x1="6.5" y1="17" x2="9.5" y2="17"/>',
  accordion:
    '<rect x="3.5" y="4" width="17" height="7" rx="2"/><path d="m16 7 1.3 1.4 1.3-1.4"/><line x1="6.5" y1="7.5" x2="12.5" y2="7.5"/><rect x="3.5" y="14" width="17" height="5.5" rx="2"/><line x1="6.5" y1="16.8" x2="12.5" y2="16.8"/>',
  disclosure:
    '<path d="m6 8.5 3 3-3 3"/><line x1="11.5" y1="11.5" x2="19" y2="11.5"/><line x1="11.5" y1="16" x2="17" y2="16" stroke-opacity="0.5"/>',

  // Overlays & Feedback
  modal:
    '<rect x="3" y="4.5" width="18" height="15" rx="2.8"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><path d="m16.5 6.4 1.6 1.6m0-1.6-1.6 1.6"/><line x1="7" y1="13.5" x2="15" y2="13.5"/>',
  alertDialog:
    '<rect x="3" y="4" width="18" height="16" rx="2.8"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="14.8" r="0.9" fill="currentColor" stroke="none"/><line x1="7" y1="17.5" x2="10.5" y2="17.5"/><line x1="13.5" y1="17.5" x2="17" y2="17.5"/>',
  drawer:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="13.5" y1="4" x2="13.5" y2="20"/><line x1="16" y1="9" x2="18.5" y2="9"/><line x1="16" y1="12.5" x2="18.5" y2="12.5"/>',
  sheet:
    '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="10" y1="14.5" x2="14" y2="14.5"/>',
  window:
    '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><line x1="3" y1="9" x2="21" y2="9"/><circle cx="6" cy="6.8" r="0.8" fill="currentColor" stroke="none"/><circle cx="8.6" cy="6.8" r="0.8" fill="currentColor" stroke="none"/><circle cx="11.2" cy="6.8" r="0.8" fill="currentColor" stroke="none"/>',
  popup:
    '<rect x="4" y="4" width="16" height="12" rx="2.5"/><path d="m9.5 16 2.5 3.5 2.5-3.5"/><line x1="8" y1="9.5" x2="16" y2="9.5"/>',
  tooltip:
    '<rect x="4" y="4.5" width="16" height="9" rx="2.5"/><path d="m10 13.5 2 2.5 2-2.5"/><circle cx="12" cy="19.5" r="1.4" fill="currentColor" stroke="none"/>',
  notification:
    '<path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 2 6.5H4c.5-1 2-2.5 2-6.5Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  lightbox:
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.5"/><path d="m4.5 17 4.5-4.2 3.5 3.2 2.8-2.6 4.2 3.6"/>',
  overlay:
    '<rect x="3" y="4" width="13" height="11" rx="2" stroke-opacity="0.45"/><rect x="8" y="9" width="13" height="11" rx="2"/>',
  affix:
    '<rect x="3.5" y="4" width="17" height="16" rx="2.5" stroke-dasharray="3 2"/><circle cx="16" cy="15.5" r="2.8" fill="currentColor" stroke="none"/>',
  floatingIndicator:
    '<rect x="3" y="8" width="18" height="8" rx="4" stroke-opacity="0.4"/><rect x="4.5" y="9.5" width="7.5" height="5" rx="2.5"/>',
  alert:
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8" cy="12" r="2.5"/><line x1="8" y1="10.8" x2="8" y2="12.2"/><line x1="13" y1="10.5" x2="18" y2="10.5"/><line x1="13" y1="13.8" x2="16.5" y2="13.8"/>',
  emptyState:
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke-dasharray="3 2"/><path d="M4.5 14h4l1.5 2h4l1.5-2h4"/>',

  // Data, Lists & Trees
  table:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><line x1="3" y1="14.8" x2="21" y2="14.8"/><line x1="9.5" y1="4" x2="9.5" y2="20"/><line x1="15.5" y1="4" x2="15.5" y2="20"/>',
  simpleTable:
    '<rect x="3" y="5" width="18" height="14" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="14.5" x2="21" y2="14.5"/><line x1="10" y1="10" x2="10" y2="19"/>',
  tree:
    '<rect x="4" y="4" width="6" height="4" rx="1"/><path d="M7 8v10h4"/><path d="M7 13h4"/><rect x="11" y="11" width="8.5" height="4" rx="1"/><rect x="11" y="16" width="8.5" height="4" rx="1"/>',
  list:
    '<rect x="3.5" y="4" width="17" height="4.5" rx="1.5"/><line x1="6.5" y1="12" x2="18" y2="12"/><line x1="6.5" y1="16.5" x2="16" y2="16.5"/><circle cx="4.5" cy="12" r="0.8" fill="currentColor" stroke="none"/><circle cx="4.5" cy="16.5" r="0.8" fill="currentColor" stroke="none"/>',
  simpleList:
    '<circle cx="5" cy="7" r="1.2" fill="currentColor" stroke="none"/><line x1="9" y1="7" x2="19.5" y2="7"/><circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none"/><line x1="9" y1="12" x2="19.5" y2="12"/><circle cx="5" cy="17" r="1.2" fill="currentColor" stroke="none"/><line x1="9" y1="17" x2="16.5" y2="17"/>',
  checkedList:
    '<path d="m4.5 7.2 1.3 1.3 2.7-2.7"/><line x1="11" y1="7.2" x2="19.5" y2="7.2"/><path d="m4.5 12.2 1.3 1.3 2.7-2.7"/><line x1="11" y1="12.2" x2="19.5" y2="12.2"/><rect x="4.5" y="15.5" width="3.5" height="3.5" rx="0.8"/><line x1="11" y1="17.2" x2="17.5" y2="17.2"/>',

  // Typography, Media & Indicators
  title:
    '<path d="M4 6v12M12 6v12M4 12h8"/><path d="M16.5 9.5 19 7.5V18"/>',
  text:
    '<path d="M4.5 6.5h15M12 6.5V18"/><line x1="8.5" y1="18" x2="15.5" y2="18"/>',
  typography:
    '<line x1="4" y1="6.5" x2="14" y2="6.5" stroke-width="2.3"/><line x1="4" y1="11" x2="20" y2="11"/><line x1="4" y1="14.5" x2="20" y2="14.5"/><line x1="4" y1="18" x2="15" y2="18"/>',
  basicLabel:
    '<path d="M4 16.5 7.5 7.5 11 16.5M5.2 13.8h4.6"/><path d="M15.2 11.2c1.2-.8 3.2-.6 3.5 1v4.3m0-2.5c-2.6 0-3.8.8-3.8 1.9 0 1 1 1.6 2.1 1.6 1 0 1.7-.5 1.7-1.2"/>',
  avatar:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.5" r="2.8"/><path d="M7.2 18.2a5.5 5.5 0 0 1 9.6 0"/>',
  icon:
    '<polygon points="12 3.5 14.5 8.8 20.2 9.5 16 13.5 17.1 19.2 12 16.4 6.9 19.2 8 13.5 3.8 9.5 9.5 8.8"/>',
  image:
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4.5 17 4.2-4 3 2.8 2.6-2.4 5.2 4.6"/>',
  badge:
    '<rect x="4" y="8" width="16" height="8" rx="4"/><circle cx="8.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><line x1="12" y1="12" x2="16.5" y2="12"/>',
  progressBar:
    '<rect x="3" y="9" width="18" height="6" rx="3"/><rect x="4.2" y="10.2" width="10.5" height="3.6" rx="1.8" fill="currentColor" stroke="none"/>',
  meter:
    '<path d="M4 16.5a8 8 0 1 1 16 0"/><line x1="12" y1="16.5" x2="16.2" y2="10.8"/><circle cx="12" cy="16.5" r="1.4" fill="currentColor" stroke="none"/>',
  loader:
    '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" stroke-opacity="0.25"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/>',
  skeleton:
    '<circle cx="6.5" cy="8.5" r="2.8"/><rect x="11.5" y="6.5" width="9" height="2.4" rx="1.2"/><rect x="11.5" y="10.8" width="6.5" height="2" rx="1"/><rect x="3.5" y="15.5" width="17" height="2.6" rx="1.3"/>'
};

/**
 * Curated directory of concrete `ville.ui.*` components using common names.
 */
const UI_COMPONENTS_SPEC = [
  // Buttons & Actions
  {
    name: "ville.ui.form.ActionIcon",
    commonName: "ActionIcon",
    category: "actions",
    icon: "actionIcon",
    description: "Compact icon-only button for toolbars, headers, and inline actions."
  },
  {
    name: "ville.ui.form.Button",
    commonName: "Button",
    category: "actions",
    icon: "button",
    description: "Standard action button with semantic variants, icons, and loading states."
  },
  {
    name: "ville.ui.form.ButtonGroup",
    commonName: "ButtonGroup",
    category: "actions",
    icon: "buttonGroup",
    description: "Groups related buttons into a unified horizontal or vertical bar."
  },
  {
    name: "ville.ui.form.FileSelectorButton",
    commonName: "FileSelectorButton",
    category: "actions",
    icon: "fileButton",
    description: "Native file picker button for selecting local files."
  },
  {
    name: "ville.ui.form.HoverButton",
    commonName: "HoverButton",
    category: "actions",
    icon: "hoverButton",
    description: "Action button that fires repeatedly while the pointer hovers over it."
  },
  {
    name: "ville.ui.form.MenuButton",
    commonName: "MenuButton",
    category: "actions",
    icon: "menuButton",
    description: "Button that opens an attached popover menu when activated."
  },
  {
    name: "ville.ui.form.RepeatButton",
    commonName: "RepeatButton",
    category: "actions",
    icon: "repeatButton",
    description: "Action button that fires continuously while pressed and held."
  },
  {
    name: "ville.ui.form.SplitButton",
    commonName: "SplitButton",
    category: "actions",
    icon: "splitButton",
    description: "Primary action button paired with a secondary dropdown menu trigger."
  },
  {
    name: "ville.ui.form.ToggleActionIcon",
    commonName: "ToggleActionIcon",
    category: "actions",
    icon: "toggleActionIcon",
    description: "Icon-only button that switches between pressed and unpressed states."
  },
  {
    name: "ville.ui.form.ToggleButton",
    commonName: "ToggleButton",
    category: "actions",
    icon: "toggleButton",
    description: "Stateful button that toggles between active and inactive states."
  },

  // Forms & Inputs
  {
    name: "ville.ui.form.CheckBox",
    commonName: "CheckBox",
    category: "forms",
    icon: "checkbox",
    description: "Binary or indeterminate checkbox control for independent selections."
  },
  {
    name: "ville.ui.form.CheckedSelectBox",
    commonName: "CheckedSelectBox",
    category: "forms",
    icon: "checkedSelect",
    description: "Multi-select dropdown with checkboxes for choosing multiple options."
  },
  {
    name: "ville.ui.control.ColorPopup",
    commonName: "ColorPopup",
    category: "forms",
    icon: "colorPopup",
    description: "Popover color swatch and custom picker panel."
  },
  {
    name: "ville.ui.control.ColorSelector",
    commonName: "ColorSelector",
    category: "forms",
    icon: "colorSelector",
    description: "Interactive color picker with hue, saturation, hex, and RGB controls."
  },
  {
    name: "ville.ui.form.ComboBox",
    commonName: "ComboBox",
    category: "forms",
    icon: "comboBox",
    description: "Editable text input paired with a filterable suggestion dropdown."
  },
  {
    name: "ville.ui.control.DateChooser",
    commonName: "DateChooser",
    category: "forms",
    icon: "dateChooser",
    description: "Interactive month calendar grid for choosing dates directly."
  },
  {
    name: "ville.ui.form.DateField",
    commonName: "DateField",
    category: "forms",
    icon: "dateField",
    description: "Date input field coupled with a popover calendar picker."
  },
  {
    name: "ville.ui.form.FieldError",
    commonName: "FieldError",
    category: "forms",
    icon: "fieldError",
    description: "Accessible inline validation error message linked to a form field."
  },
  {
    name: "ville.ui.form.FieldSet",
    commonName: "FieldSet",
    category: "forms",
    icon: "fieldset",
    description: "Semantic fieldset container with a legend grouping related form controls."
  },
  {
    name: "ville.ui.form.FileUpload",
    commonName: "FileUpload",
    category: "forms",
    icon: "fileUpload",
    description: "Drag-and-drop dropzone and native picker for uploading files."
  },
  {
    name: "ville.ui.form.Form",
    commonName: "Form",
    category: "forms",
    icon: "form",
    description: "Manages form fields, validation rules, reset state, and serialization."
  },
  {
    name: "ville.ui.form.Label",
    commonName: "Form Label",
    category: "forms",
    icon: "formLabel",
    description: "Accessible form label bound directly to an input control."
  },
  {
    name: "ville.ui.form.InputGroup",
    commonName: "InputGroup",
    category: "forms",
    icon: "inputGroup",
    description: "Combines an input field with leading or trailing icons, text, or buttons."
  },
  {
    name: "ville.ui.form.NativeSelect",
    commonName: "NativeSelect",
    category: "forms",
    icon: "nativeSelect",
    description: "Lightweight native HTML select dropdown with zero overlay overhead."
  },
  {
    name: "ville.ui.form.PasswordField",
    commonName: "PasswordField",
    category: "forms",
    icon: "passwordField",
    description: "Masked password input field for secure credential entry."
  },
  {
    name: "ville.ui.form.PinInput",
    commonName: "PinInput",
    category: "forms",
    icon: "pinInput",
    description: "Segmented character boxes for one-time passcodes and verification PINs."
  },
  {
    name: "ville.ui.form.RadioButton",
    commonName: "RadioButton",
    category: "forms",
    icon: "radio",
    description: "Single selectable option within a mutually exclusive radio group."
  },
  {
    name: "ville.ui.form.RadioButtonGroup",
    commonName: "RadioButtonGroup",
    category: "forms",
    icon: "radioGroup",
    description: "Layout container arranging radio buttons with single-choice selection."
  },
  {
    name: "ville.ui.form.SearchField",
    commonName: "SearchField",
    category: "forms",
    icon: "searchField",
    description: "Search input with built-in icon, clear action, and live query events."
  },
  {
    name: "ville.ui.form.SegmentedControl",
    commonName: "SegmentedControl",
    category: "forms",
    icon: "segmentedControl",
    description: "Linear pill selector for switching cleanly between modes or views."
  },
  {
    name: "ville.ui.form.SelectBox",
    commonName: "SelectBox",
    category: "forms",
    icon: "selectBox",
    description: "Popover dropdown selector for choosing a single option from a list."
  },
  {
    name: "ville.ui.form.Slider",
    commonName: "Slider",
    category: "forms",
    icon: "slider",
    description: "Range track control for selecting a numeric value along a continuum."
  },
  {
    name: "ville.ui.form.Spinner",
    commonName: "Spinner",
    category: "forms",
    icon: "spinner",
    description: "Numeric input with step increment and decrement controls."
  },
  {
    name: "ville.ui.form.Switch",
    commonName: "Switch",
    category: "forms",
    icon: "switch",
    description: "Sliding on/off toggle control for immediate boolean settings."
  },
  {
    name: "ville.ui.form.Tag",
    commonName: "Tag",
    category: "forms",
    icon: "tag",
    description: "Compact pill chip for categories, filters, and removable tokens."
  },
  {
    name: "ville.ui.form.TextArea",
    commonName: "TextArea",
    category: "forms",
    icon: "textArea",
    description: "Multi-line text input for longer notes, descriptions, and comments."
  },
  {
    name: "ville.ui.form.TextField",
    commonName: "TextField",
    category: "forms",
    icon: "textField",
    description: "Single-line text input with native HTML5 validation and clear states."
  },
  {
    name: "ville.ui.form.Validator",
    commonName: "Validator",
    category: "forms",
    icon: "validator",
    description: "Composable sync and async validation coordinator for form fields."
  },

  // Layout & Containers
  {
    name: "ville.ui.layout.AppShell",
    commonName: "AppShell",
    category: "layout",
    icon: "appShell",
    description: "Responsive application frame with header, navbar, aside, main, and footer slots."
  },
  {
    name: "ville.ui.core.Box",
    commonName: "Box",
    category: "layout",
    icon: "box",
    description: "Fundamental semantic HTML wrapper container for custom layouts."
  },
  {
    name: "ville.ui.layout.Canvas",
    commonName: "Canvas",
    category: "layout",
    icon: "canvas",
    description: "Coordinate-based container for explicit edge and freeform positioning."
  },
  {
    name: "ville.ui.container.Card",
    commonName: "Card",
    category: "layout",
    icon: "card",
    description: "Semantic article surface for grouping related content and actions."
  },
  {
    name: "ville.ui.layout.Center",
    commonName: "Center",
    category: "layout",
    icon: "center",
    description: "Centers child content horizontally and vertically within its bounds."
  },
  {
    name: "ville.ui.container.Composite",
    commonName: "Composite",
    category: "layout",
    icon: "composite",
    description: "Generic container widget compatible with any Ville UI layout manager."
  },
  {
    name: "ville.ui.layout.Container",
    commonName: "Container",
    category: "layout",
    icon: "container",
    description: "Centered max-width wrapper that keeps page content cleanly bounded."
  },
  {
    name: "ville.ui.core.Divider",
    commonName: "Divider",
    category: "layout",
    icon: "divider",
    description: "Horizontal or vertical rule for visually separating sections of content."
  },
  {
    name: "ville.ui.layout.Dock",
    commonName: "Dock",
    category: "layout",
    icon: "dock",
    description: "Edge-docked layout anchoring panes to north, south, east, west, and center."
  },
  {
    name: "ville.ui.layout.Flex",
    commonName: "Flex",
    category: "layout",
    icon: "flex",
    description: "General-purpose CSS Flexbox container with directional and alignment props."
  },
  {
    name: "ville.ui.layout.Flow",
    commonName: "Flow",
    category: "layout",
    icon: "flow",
    description: "Wrapping flow layout that distributes items neatly across multiple lines."
  },
  {
    name: "ville.ui.layout.Grid",
    commonName: "Grid",
    category: "layout",
    icon: "grid",
    description: "Two-dimensional CSS Grid layout for structured multi-column interfaces."
  },
  {
    name: "ville.ui.layout.Grow",
    commonName: "Grow",
    category: "layout",
    icon: "grow",
    description: "Stretch layout that expands every child to fill its available bounds."
  },
  {
    name: "ville.ui.layout.HBox",
    commonName: "HBox",
    category: "layout",
    icon: "hbox",
    description: "Horizontal box layout manager with classic flex-ratio sizing."
  },
  {
    name: "ville.ui.layout.HGroup",
    commonName: "HGroup",
    category: "layout",
    icon: "hgroup",
    description: "Horizontal flex row with gap, alignment, justify, and wrap controls."
  },
  {
    name: "ville.ui.core.Paper",
    commonName: "Paper",
    category: "layout",
    icon: "paper",
    description: "Elevated surface panel with theme-aware background, border, and radius."
  },
  {
    name: "ville.ui.container.Resizer",
    commonName: "Resizer",
    category: "layout",
    icon: "resizer",
    description: "Container whose edges can be dragged to resize interactively."
  },
  {
    name: "ville.ui.container.Scroll",
    commonName: "Scroll",
    category: "layout",
    icon: "scroll",
    description: "Native overflow scroll viewport with scroll shadow and scrollend support."
  },
  {
    name: "ville.ui.layout.SimpleGrid",
    commonName: "SimpleGrid",
    category: "layout",
    icon: "simpleGrid",
    description: "Responsive equal-width column grid for cards, tiles, and galleries."
  },
  {
    name: "ville.ui.container.SlideBar",
    commonName: "SlideBar",
    category: "layout",
    icon: "slideBar",
    description: "Overflow viewport with step buttons for scrolling long strips of controls."
  },
  {
    name: "ville.ui.core.Spacer",
    commonName: "Spacer",
    category: "layout",
    icon: "spacer",
    description: "Flexible empty element used to push toolbar or flex items apart."
  },
  {
    name: "ville.ui.splitpane.Pane",
    commonName: "SplitPane",
    category: "layout",
    icon: "splitPane",
    description: "Two-region workspace divided by an interactive draggable splitter bar."
  },
  {
    name: "ville.ui.container.Stack",
    commonName: "Stack",
    category: "layout",
    icon: "stack",
    description: "View deck container that renders only one active child panel at a time."
  },
  {
    name: "ville.ui.layout.VBox",
    commonName: "VBox",
    category: "layout",
    icon: "vbox",
    description: "Vertical box layout manager with classic flex-ratio sizing."
  },
  {
    name: "ville.ui.layout.VStack",
    commonName: "VStack",
    category: "layout",
    icon: "vstack",
    description: "Vertical flex stack that spaces children evenly down a column."
  },

  // Navigation & Menus
  {
    name: "ville.ui.disclosure.Accordion",
    commonName: "Accordion",
    category: "navigation",
    icon: "accordion",
    description: "Stacked collapsible panels for organizing FAQs and grouped settings."
  },
  {
    name: "ville.ui.navigation.Anchor",
    commonName: "Anchor",
    category: "navigation",
    icon: "anchor",
    description: "Semantic hyperlink styled cleanly with theme hover and focus rings."
  },
  {
    name: "ville.ui.navigation.Breadcrumbs",
    commonName: "Breadcrumbs",
    category: "navigation",
    icon: "breadcrumbs",
    description: "Hierarchical trail displaying the current location and parent pages."
  },
  {
    name: "ville.ui.navigation.Burger",
    commonName: "Burger",
    category: "navigation",
    icon: "burger",
    description: "Animated menu toggle button for opening and closing navigation drawers."
  },
  {
    name: "ville.ui.disclosure.Disclosure",
    commonName: "Disclosure",
    category: "navigation",
    icon: "disclosure",
    description: "Native HTML details-and-summary panel for toggling secondary content."
  },
  {
    name: "ville.ui.menu.Menu",
    commonName: "Menu",
    category: "navigation",
    icon: "menu",
    description: "Top-layer popover menu supporting actions, checkboxes, radios, and submenus."
  },
  {
    name: "ville.ui.toolbar.MenuBar",
    commonName: "MenuBar",
    category: "navigation",
    icon: "menubar",
    description: "Desktop-style top menu bar hosting cascading application menus."
  },
  {
    name: "ville.ui.navigation.NavLink",
    commonName: "NavLink",
    category: "navigation",
    icon: "navlink",
    description: "Sidebar navigation item with active state, icon, and nested sub-items."
  },
  {
    name: "ville.ui.navigation.Pagination",
    commonName: "Pagination",
    category: "navigation",
    icon: "pagination",
    description: "Page number bar for stepping through multi-page lists and tables."
  },
  {
    name: "ville.ui.navigation.Stepper",
    commonName: "Stepper",
    category: "navigation",
    icon: "stepper",
    description: "Multi-step progress indicator guiding users through a staged workflow."
  },
  {
    name: "ville.ui.tabview.TabView",
    commonName: "TabView",
    category: "navigation",
    icon: "tabview",
    description: "Multi-page tabbed interface switching panels from a semantic tab bar."
  },
  {
    name: "ville.ui.toolbar.ToolBar",
    commonName: "ToolBar",
    category: "navigation",
    icon: "toolbar",
    description: "Horizontal bar grouping action buttons, split menus, and flexible spacers."
  },

  // Overlays & Feedback
  {
    name: "ville.ui.overlay.Affix",
    commonName: "Affix",
    category: "overlays",
    icon: "affix",
    description: "Fixed viewport-corner wrapper for floating controls like back-to-top actions."
  },
  {
    name: "ville.ui.feedback.Alert",
    commonName: "Alert",
    category: "overlays",
    icon: "alert",
    description: "Inline status banner highlighting info, success, warning, or error notices."
  },
  {
    name: "ville.ui.overlay.AlertDialog",
    commonName: "AlertDialog",
    category: "overlays",
    icon: "alertDialog",
    description: "Focused confirmation dialog for destructive or high-impact decisions."
  },
  {
    name: "ville.ui.overlay.Drawer",
    commonName: "Drawer",
    category: "overlays",
    icon: "drawer",
    description: "Top-layer slide-over panel anchored to any edge of the viewport."
  },
  {
    name: "ville.ui.feedback.EmptyState",
    commonName: "EmptyState",
    category: "overlays",
    icon: "emptyState",
    description: "Structured placeholder displayed when a list, search, or table has no data."
  },
  {
    name: "ville.ui.overlay.FloatingIndicator",
    commonName: "FloatingIndicator",
    category: "overlays",
    icon: "floatingIndicator",
    description: "Animated highlight pill that glides smoothly between active controls."
  },
  {
    name: "ville.ui.overlay.LightBox",
    commonName: "LightBox",
    category: "overlays",
    icon: "lightbox",
    description: "Full-screen or contained media viewer for inspecting images and galleries."
  },
  {
    name: "ville.ui.overlay.Modal",
    commonName: "Modal",
    category: "overlays",
    icon: "modal",
    description: "Centered top-layer native dialog for focused forms and workflows."
  },
  {
    name: "ville.ui.overlay.Notification",
    commonName: "Notification",
    category: "overlays",
    icon: "notification",
    description: "Top-layer toast notification stack for transient status updates."
  },
  {
    name: "ville.ui.overlay.Overlay",
    commonName: "Overlay",
    category: "overlays",
    icon: "overlay",
    description: "Translucent backdrop scrim for dimming content behind active layers."
  },
  {
    name: "ville.ui.overlay.Popup",
    commonName: "Popup",
    category: "overlays",
    icon: "popup",
    description: "Lightweight top-layer popover anchored cleanly above surrounding content."
  },
  {
    name: "ville.ui.overlay.Sheet",
    commonName: "Sheet",
    category: "overlays",
    icon: "sheet",
    description: "Swipeable edge sheet built for mobile actions and contextual drawers."
  },
  {
    name: "ville.ui.overlay.ToolTip",
    commonName: "ToolTip",
    category: "overlays",
    icon: "tooltip",
    description: "Contextual hint popover revealed on hover or keyboard focus."
  },
  {
    name: "ville.ui.overlay.Window",
    commonName: "Window",
    category: "overlays",
    icon: "window",
    description: "Floating, draggable, resizable desktop-style window container."
  },

  // Data, Lists & Trees
  {
    name: "ville.ui.form.CheckedList",
    commonName: "CheckedList",
    category: "data",
    icon: "checkedList",
    description: "Scrollable multi-select list with per-row checkboxes."
  },
  {
    name: "ville.ui.list.List",
    commonName: "List",
    category: "data",
    icon: "list",
    description: "Interactive selectable list with data binding and keyboard navigation."
  },
  {
    name: "ville.ui.list.SimpleList",
    commonName: "SimpleList",
    category: "data",
    icon: "simpleList",
    description: "Semantic bulleted or numbered list for static and dynamic items."
  },
  {
    name: "ville.ui.table.SimpleTable",
    commonName: "SimpleTable",
    category: "data",
    icon: "simpleTable",
    description: "Semantic HTML table for structured rows, columns, and compact summaries."
  },
  {
    name: "ville.ui.table.Table",
    commonName: "Table",
    category: "data",
    icon: "table",
    description: "Virtualized enterprise data grid with sorting, selection, and cell editors."
  },
  {
    name: "ville.ui.tree.Tree",
    commonName: "Tree",
    category: "data",
    icon: "tree",
    description: "Hierarchical expandable tree view with folder nodes and keyboard support."
  },

  // Typography, Media & Indicators
  {
    name: "ville.ui.basic.Avatar",
    commonName: "Avatar",
    category: "media",
    icon: "avatar",
    description: "Circular user badge supporting photos, initials, and status fallbacks."
  },
  {
    name: "ville.ui.indicator.Badge",
    commonName: "Badge",
    category: "media",
    icon: "badge",
    description: "Compact status pill for labels, counts, and semantic indicators."
  },
  {
    name: "ville.ui.basic.Icon",
    commonName: "Icon",
    category: "media",
    icon: "icon",
    description: "Standalone SVG and glyph icon component inheriting theme color."
  },
  {
    name: "ville.ui.basic.Image",
    commonName: "Image",
    category: "media",
    icon: "image",
    description: "Responsive native image component with sizing and fallback handling."
  },
  {
    name: "ville.ui.basic.Label",
    commonName: "Label",
    category: "media",
    icon: "basicLabel",
    description: "Compact inline text label for widgets, captions, and readouts."
  },
  {
    name: "ville.ui.indicator.Loader",
    commonName: "Loader",
    category: "media",
    icon: "loader",
    description: "Animated loading indicator for pending views and async actions."
  },
  {
    name: "ville.ui.indicator.Meter",
    commonName: "Meter",
    category: "media",
    icon: "meter",
    description: "Semantic scalar gauge showing a value within a known min/max range."
  },
  {
    name: "ville.ui.indicator.ProgressBar",
    commonName: "ProgressBar",
    category: "media",
    icon: "progressBar",
    description: "Determinate or indeterminate horizontal bar tracking task progress."
  },
  {
    name: "ville.ui.indicator.Skeleton",
    commonName: "Skeleton",
    category: "media",
    icon: "skeleton",
    description: "Shimmering placeholder displayed while page content is loading."
  },
  {
    name: "ville.ui.typography.Text",
    commonName: "Text",
    category: "media",
    icon: "text",
    description: "Polymorphic body text primitive with size, weight, and muted styles."
  },
  {
    name: "ville.ui.typography.Title",
    commonName: "Title",
    category: "media",
    icon: "title",
    description: "Semantic heading levels (H1-H6) with consistent typographic hierarchy."
  },
  {
    name: "ville.ui.typography.Typography",
    commonName: "Typography",
    category: "media",
    icon: "typography",
    description: "Styled prose container for rich HTML documents and long-form articles."
  }
];

/**
 * Validates and builds the `uiGallery` payload embedded into `api-index.json`.
 *
 * @param {Object<string, Object>} classes Full introspected class registry.
 * @returns {{ categories: Array<Object>, icons: Object<string, string>, components: Array<Object> }}
 */
function buildUiGallery(classes) {
  const components = [];
  for (const spec of UI_COMPONENTS_SPEC) {
    if (!classes || !classes[spec.name]) {
      console.warn(`⚠️  [ui-components-catalog] Skipping missing class: ${spec.name}`);
      continue;
    }
    components.push({
      name: spec.name,
      commonName: spec.commonName,
      category: spec.category,
      icon: spec.icon,
      description: spec.description
    });
  }

  return {
    categories: UI_COMPONENT_CATEGORIES,
    icons: UI_COMPONENT_ICONS,
    components
  };
}

module.exports = {
  UI_COMPONENT_CATEGORIES,
  UI_COMPONENT_ICONS,
  UI_COMPONENTS_SPEC,
  buildUiGallery
};
