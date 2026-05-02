// ============================================================
// Nahsan — Template Catalog (100 templates)
// 10 layouts x 10 palettes = 100 combinations.
// Exposes: window.NahsanTemplates
// ============================================================

(function initTemplateCatalog() {
  const LAYOUTS = [
    {
      id: "apex",
      name: "Apex",
      description: "Clean single-column layout with strong section hierarchy.",
      categories: ["tech", "creative", "entry"],
      font: "Inter, Arial, sans-serif",
    },
    {
      id: "ledger",
      name: "Ledger",
      description: "Strict, ATS-friendly formatting with compact spacing.",
      categories: ["corporate", "entry"],
      font: "Arial, Helvetica, sans-serif",
    },
    {
      id: "signal",
      name: "Signal",
      description: "Modern engineering layout tuned for impact bullets and keywords.",
      categories: ["tech"],
      font: "Inter, Arial, sans-serif",
    },
    {
      id: "muse",
      name: "Muse",
      description: "Creative headline styling with subtle accent separators.",
      categories: ["creative"],
      font: "Inter, Arial, sans-serif",
    },
    {
      id: "summit",
      name: "Summit",
      description: "Executive-first layout with crisp typography and confident spacing.",
      categories: ["corporate"],
      font: "Georgia, 'Times New Roman', serif",
    },
    {
      id: "vector",
      name: "Vector",
      description: "Two-column portfolio layout with a dedicated highlights rail.",
      categories: ["creative", "tech"],
      font: "Inter, Arial, sans-serif",
    },
    {
      id: "bridge",
      name: "Bridge",
      description: "Consulting format designed for cross-functional impact storytelling.",
      categories: ["corporate", "tech"],
      font: "Inter, Arial, sans-serif",
    },
    {
      id: "sprint",
      name: "Sprint",
      description: "Startup-ready layout that keeps metrics and delivery front and center.",
      categories: ["tech", "entry"],
      font: "Inter, Arial, sans-serif",
    },
    {
      id: "scholar",
      name: "Scholar",
      description: "Research-friendly layout that prioritizes publications and rigor.",
      categories: ["corporate", "entry"],
      font: "Georgia, 'Times New Roman', serif",
    },
    {
      id: "atlas",
      name: "Atlas",
      description: "Balanced layout that reads well for any industry and seniority.",
      categories: ["tech", "creative", "corporate"],
      font: "Inter, Arial, sans-serif",
    },
  ];

  const PALETTES = [
    { id: "teal", name: "Teal", accent: "#0d9488" },
    { id: "sky", name: "Sky", accent: "#2563eb" },
    { id: "coral", name: "Coral", accent: "#f43f5e" },
    { id: "mint", name: "Mint", accent: "#059669" },
    { id: "amber", name: "Amber", accent: "#f59e0b" },
    { id: "graphite", name: "Graphite", accent: "#111827" },
    { id: "cyan", name: "Cyan", accent: "#0891b2" },
    { id: "indigo", name: "Indigo", accent: "#4f46e5" },
    { id: "lime", name: "Lime", accent: "#65a30d" },
    { id: "rose", name: "Rose", accent: "#be123c" },
  ];

  const LEGACY_MAP = {
    "modern minimalist": "apex-teal",
    "ats optimized": "ledger-graphite",
    "google style": "signal-sky",
    "creative glass": "muse-cyan",
    "software engineer": "signal-teal",
    "executive leadership": "summit-graphite",
    "design portfolio": "vector-coral",
    "consultant pro": "bridge-graphite",
    "startup hustler": "sprint-mint",
    "academic researcher": "scholar-graphite",
    "luxury dark": "summit-graphite",
  };

  function byId(list, id) {
    return list.find((item) => item.id === id) || null;
  }

  function hexToRgb(hex) {
    const normalized = String(hex || "").replace("#", "").trim();
    if (normalized.length !== 6) return null;
    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }

  function rgba(hex, a) {
    const rgb = hexToRgb(hex);
    if (!rgb) return `rgba(13,148,136,${a})`;
    return `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`;
  }

  function normalizeTemplateId(value) {
    if (!value) return "apex-teal";
    const raw = String(value).trim();
    const lower = raw.toLowerCase();

    // Direct match: layout-palette
    if (/^[a-z]+-[a-z]+$/.test(lower)) {
      const [layoutId, paletteId] = lower.split("-");
      if (byId(LAYOUTS, layoutId) && byId(PALETTES, paletteId)) return `${layoutId}-${paletteId}`;
    }

    // Legacy names
    if (LEGACY_MAP[lower]) return LEGACY_MAP[lower];

    // If we get just a layout id, default to teal.
    if (byId(LAYOUTS, lower)) return `${lower}-teal`;

    // If we get just a palette id, default to apex.
    if (byId(PALETTES, lower)) return `apex-${lower}`;

    return "apex-teal";
  }

  function getTheme(templateIdOrName) {
    const id = normalizeTemplateId(templateIdOrName);
    const [layoutId, paletteId] = id.split("-");
    const layout = byId(LAYOUTS, layoutId) || LAYOUTS[0];
    const palette = byId(PALETTES, paletteId) || PALETTES[0];

    return {
      id,
      layout: layout.id,
      palette: palette.id,
      accent: palette.accent,
      accentSoft: rgba(palette.accent, 0.12),
      divider: rgba(palette.accent, 0.28),
      surface: "#ffffff",
      text: "#0f172a",
      muted: "#475569",
      font: layout.font,
      dark: false,
      layoutName: layout.name,
      paletteName: palette.name,
    };
  }

  const templates = [];
  LAYOUTS.forEach((layout) => {
    PALETTES.forEach((palette) => {
      templates.push({
        id: `${layout.id}-${palette.id}`,
        name: `${layout.name} ${palette.name}`,
        layout: layout.id,
        palette: palette.id,
        layoutName: layout.name,
        paletteName: palette.name,
        accent: palette.accent,
        categories: layout.categories.slice(),
        description: layout.description,
      });
    });
  });

  window.NahsanTemplates = {
    layouts: LAYOUTS,
    palettes: PALETTES,
    templates,
    normalizeTemplateId,
    getTheme,
    getTemplate(idOrName) {
      const id = normalizeTemplateId(idOrName);
      return templates.find((tmpl) => tmpl.id === id) || templates[0];
    },
  };
})();
