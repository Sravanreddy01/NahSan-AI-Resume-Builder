// ============================================================
// Nahsan — Templates Logic (100 templates)
// ============================================================

const TEMPLATE_ID_KEY = "nahsan_template_id";
const LEGACY_TEMPLATE_KEY = "svsAiTemplate";

function getCatalog() {
  return window.NahsanTemplates || null;
}

function getSelectedTemplateId() {
  const catalog = getCatalog();
  const raw = localStorage.getItem(TEMPLATE_ID_KEY) || localStorage.getItem(LEGACY_TEMPLATE_KEY) || "";
  return catalog ? catalog.normalizeTemplateId(raw) : raw;
}

function getSelectedTemplateLabel() {
  const catalog = getCatalog();
  const selected = getSelectedTemplateId();
  return catalog ? catalog.getTemplate(selected).name : selected;
}

function setSelectedTemplateId(templateId) {
  const catalog = getCatalog();
  const normalized = catalog ? catalog.normalizeTemplateId(templateId) : String(templateId || "");
  localStorage.setItem(TEMPLATE_ID_KEY, normalized);

  // Keep a readable legacy key so older flows don't break.
  const tmpl = catalog ? catalog.getTemplate(normalized) : null;
  if (tmpl) localStorage.setItem(LEGACY_TEMPLATE_KEY, tmpl.name);

  // Persist in the builder draft too so Create opens with the right selection.
  const draft = window.NahsanRuntime?.getDraft?.("builder-workspace") || {};
  window.NahsanRuntime?.saveDraft?.("builder-workspace", {
    ...draft,
    template: normalized,
  });

  return normalized;
}

function showToast(message, type = "info") {
  const globalToast = window.showToast;
  if (typeof globalToast === "function" && globalToast !== showToast) {
    globalToast(message, type);
    return;
  }

  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 260);
  }, 2800);
}

function selectTemplate(templateId) {
  const catalog = getCatalog();
  const normalized = setSelectedTemplateId(templateId);
  const label = catalog ? catalog.getTemplate(normalized).name : normalized;
  updateSelectedTemplateState();
  showToast(`Selected ${label}. Opening the builder...`, "success");
  setTimeout(() => {
    window.location.href = "create.html";
  }, 650);
}

function templateCardHtml(tmpl) {
  const cats = (tmpl.categories || []).join(" ");
  const accent = tmpl.accent || "#0d9488";
  const badge = tmpl.layout === "ledger" ? "ATS" : tmpl.layout === "summit" ? "EXEC" : "PRO";
  const badgeClass = tmpl.layout === "ledger" ? "pro" : tmpl.layout === "signal" ? "new" : "";
  const fitLabel = (tmpl.categories || []).includes("tech")
    ? "AI TECH"
    : (tmpl.categories || []).includes("creative")
      ? "AI CREATIVE"
      : (tmpl.categories || []).includes("corporate")
        ? "AI BUSINESS"
        : "AI READY";

  return `
    <div class="template-card" data-category="${cats}" data-layout="${tmpl.layout}" data-template-name="${tmpl.name.toLowerCase()}" data-template-id="${tmpl.id}" onclick="selectTemplate('${tmpl.id}')">
      <div class="mockup" style="border-top:5px solid ${accent}">
        <span class="template-badge ${badgeClass}">${badge}</span>
        <span class="template-score">${fitLabel}</span>
        <div class="m-title" style="background:${accent}1f"></div>
        <div class="m-line" style="width:78%"></div>
        <div class="m-line" style="width:92%"></div>
        <div class="m-line" style="width:64%"></div>
        <div class="m-section" style="background:${accent}1a"></div>
        <div class="m-line" style="width:86%"></div>
        <div class="m-line" style="width:96%"></div>
        <div class="m-skills">
          <div class="m-skill" style="width:36%;background:${accent}26"></div>
          <div class="m-skill" style="width:24%;background:${accent}1a"></div>
          <div class="m-skill" style="width:28%;background:${accent}2e"></div>
        </div>
      </div>
      <div class="template-info">
        <h3>${tmpl.name}</h3>
        <p>${tmpl.description}</p>
        <div class="template-tags">
          <span class="tag">${tmpl.layoutName}</span>
          <span class="tag">${tmpl.paletteName}</span>
          <span class="tag">${(tmpl.categories || [])[0] || "universal"}</span>
        </div>
      </div>
      <button class="btn-use" type="button">Use Template</button>
    </div>
  `;
}

function updateSelectedTemplateState() {
  const selected = getSelectedTemplateId();
  document.querySelectorAll(".template-card").forEach((card) => {
    const id = card.getAttribute("data-template-id") || "";
    const button = card.querySelector(".btn-use");
    const isSelected = selected && id === selected;

    card.classList.toggle("selected-template", Boolean(isSelected));
    if (button) button.textContent = isSelected ? "Selected Template ✓" : "Use Template";
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const catalog = getCatalog();
  const filterBar = document.querySelector(".filter-bar");
  const grid = document.getElementById("templates-grid");
  const roleInput = document.getElementById("template-role-input");
  const matchNote = document.getElementById("ai-match-note");
  const signoutButton = document.getElementById("template-signout");

  signoutButton?.addEventListener("click", async () => {
    await window.NahsanRuntime?.authSignOut?.();
    window.location.href = "auth.html";
  });

  if (!filterBar || !grid) return;

  if (!catalog || !Array.isArray(catalog.templates) || !catalog.templates.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;padding:2.5rem;border-radius:18px;border:1px solid var(--border);background:rgba(255,255,255,0.04);color:var(--text-muted);text-align:center;">Template catalog failed to load.</div>`;
    return;
  }

  const toolbar = document.createElement("div");
  toolbar.style.cssText = "display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;margin:-0.2rem 0 1.25rem;";
  toolbar.innerHTML = `
    <div id="template-selection-note" style="font-size:0.82rem;color:var(--text-muted);font-weight:700;">Selected template: <span style="color:var(--primary-light)">${getSelectedTemplateLabel()}</span></div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
      <input id="template-search" type="text" placeholder="Search all templates" style="padding:10px 14px;border-radius:8px;border:1px solid var(--border);background:rgba(255,255,255,0.03);color:var(--text);font:inherit;min-width:220px;">
      <span id="template-count" style="font-size:0.78rem;color:var(--primary-light);font-weight:900;">0 templates</span>
    </div>
  `;
  filterBar.insertAdjacentElement("afterend", toolbar);

  grid.innerHTML = catalog.templates.map(templateCardHtml).join("");

  const searchInput = document.getElementById("template-search");
  const countEl = document.getElementById("template-count");
  const noteEl = document.getElementById("template-selection-note");
  let activeCategory = "all";
  let activeAiCategory = "all";

  const categoryLabels = {
    all: "all paths",
    tech: "tech and engineering",
    creative: "creative and design",
    corporate: "corporate and finance",
    entry: "entry level",
  };

  const inferCategory = (text) => {
    const value = String(text || "").toLowerCase();
    if (!value) return "all";
    if (/(engineer|developer|software|frontend|front-end|backend|back-end|fullstack|full-stack|data|ai|ml|cloud|devops|cyber|security|product)/.test(value)) return "tech";
    if (/(designer|design|creative|ui|ux|brand|content|writer|marketing|motion|visual|artist)/.test(value)) return "creative";
    if (/(finance|consult|consultant|manager|operations|sales|business|analyst|executive|leadership|strategy|accounting|banking)/.test(value)) return "corporate";
    if (/(student|intern|internship|entry|graduate|junior|fresher|starter|first job)/.test(value)) return "entry";
    return "all";
  };

  const applyFilters = () => {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const roleQuery = (roleInput?.value || "").trim().toLowerCase();
    const inferredCategory = activeAiCategory === "all" ? inferCategory(roleQuery) : activeAiCategory;
    let visibleCount = 0;
    let aiMatchCount = 0;

    document.querySelectorAll(".template-card").forEach((card) => {
      const text = (card.textContent || "").toLowerCase();
      const category = (card.dataset.category || "").toLowerCase();
      const matchesCategory = activeCategory === "all" || category.includes(activeCategory);
      const matchesAiCategory = inferredCategory === "all" || category.includes(inferredCategory);
      const matchesQuery = !query || text.includes(query);
      const matchesRole = !roleQuery || text.includes(roleQuery) || matchesAiCategory || (card.dataset.templateName || "").includes(roleQuery);
      const visible = matchesCategory && matchesAiCategory && matchesQuery && matchesRole;
      card.style.display = visible ? "" : "none";
      const isAiMatch = visible && inferredCategory !== "all" && category.includes(inferredCategory);
      card.classList.toggle("ai-recommended", isAiMatch);
      if (visible) visibleCount += 1;
      if (isAiMatch) aiMatchCount += 1;
    });

    if (countEl) countEl.textContent = `${visibleCount} templates`;
    if (noteEl) noteEl.innerHTML = `Selected template: <span style="color:var(--primary-light)">${getSelectedTemplateLabel()}</span>`;
    if (matchNote) {
      const categoryLabel = categoryLabels[inferredCategory] || "your role";
      matchNote.textContent = inferredCategory === "all"
        ? "AI is ready to recommend a template."
        : `AI surfaced ${aiMatchCount} ${categoryLabel} matches${roleQuery ? ` for "${roleQuery}"` : ""}.`;
    }
    updateSelectedTemplateState();
  };

  searchInput?.addEventListener("input", applyFilters);
  roleInput?.addEventListener("input", () => {
    if (activeAiCategory !== "all") return applyFilters();
    document.querySelectorAll(".ai-pill").forEach((button) => {
      button.classList.toggle("active", button.dataset.aiCategory === "all");
    });
    applyFilters();
  });

  document.querySelectorAll(".ai-pill").forEach((button) => {
    button.addEventListener("click", () => {
      activeAiCategory = String(button.dataset.aiCategory || "all").toLowerCase();
      document.querySelectorAll(".ai-pill").forEach((pill) => {
        pill.classList.toggle("active", pill === button);
      });
      applyFilters();
    });
  });

  window.filterTemplates = function filterTemplates(category) {
    activeCategory = String(category || "all").toLowerCase();
    document.querySelectorAll(".filter-btn").forEach((button) => {
      const label = (button.textContent || "").toLowerCase();
      const isActive =
        (activeCategory === "all" && label.includes("all")) ||
        label.includes(activeCategory);
      button.classList.toggle("active", isActive);
    });
    applyFilters();
  };

  applyFilters();
});
