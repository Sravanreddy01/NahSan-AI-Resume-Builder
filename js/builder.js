// ============================================================
// Nahsan — Resume Builder Logic
// Realistic draft handling, live preview, and local-aware saves.
// ============================================================

(function initNahsanBuilder() {
  if (window.NahsanBuilderLoaded) return;
  window.NahsanBuilderLoaded = true;

  const resumeForm = document.getElementById("resume-form");
  const resumeContent = document.getElementById("resume-content");
  const genLoader = document.getElementById("gen-loader");
  const genText = document.getElementById("gen-text");
  const fileUpload = document.getElementById("file-upload");
  const fileName = document.getElementById("file-name");
  const uploadZone = document.getElementById("upload-zone");
  const templateSelector = document.getElementById("template-selector");
  const zoomSelector = document.getElementById("zoom-selector");
  const resumeContainer = document.getElementById("resume-output-container");

  const BUILDER_DRAFT_KEY = "builder-workspace";
  let lastGeneratedResume = "";
  let isDirtyAfterGenerate = false;

  if (resumeForm && resumeContent) {
    const draftMeta = document.createElement("div");
    draftMeta.id = "draft-meta";
    draftMeta.style.cssText = "margin:10px 0 14px;padding:10px 12px;border-radius:12px;background:rgba(13,148,136,0.08);border:1px solid rgba(13,148,136,0.12);font-size:0.78rem;color:var(--text-muted);line-height:1.5;";
    const strengthWrapper = document.querySelector(".strength-wrapper");
    strengthWrapper?.insertAdjacentElement("afterend", draftMeta);

    const matchPanel = document.createElement("div");
    matchPanel.id = "job-match-panel";
    matchPanel.style.cssText = "margin:0 0 1rem;padding:14px 16px;border-radius:16px;background:rgba(255,255,255,0.03);border:1px solid var(--border);";
    const contentPanel = document.getElementById("content-panel");
    contentPanel?.insertBefore(matchPanel, contentPanel.querySelector(".form-section"));

    const debounce = (fn, delay) => {
      let timeout;
      return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn(...args), delay);
      };
    };

    const previewTheme = {
      "Modern Minimalist": { accent: "#0d9488", bg: "#ffffff", text: "#1f2937" },
      "ATS Optimized": { accent: "#111111", bg: "#ffffff", text: "#111111" },
      "Google Style": { accent: "#4285F4", bg: "#ffffff", text: "#1f2937" },
      "Creative Glass": { accent: "#7c3aed", bg: "#ffffff", text: "#1f2937" },
      "Software Engineer": { accent: "#10b981", bg: "#ffffff", text: "#0f172a" },
      "Executive Leadership": { accent: "#1e293b", bg: "#ffffff", text: "#172033" },
      "Design Portfolio": { accent: "#ec4899", bg: "#ffffff", text: "#1f2937" },
      "Consultant Pro": { accent: "#334155", bg: "#ffffff", text: "#1f2937" },
      "Startup Hustler": { accent: "#22c55e", bg: "#ffffff", text: "#0f172a" },
      "Academic Researcher": { accent: "#44403c", bg: "#ffffff", text: "#1c1917" },
      "Luxury Dark": { accent: "#fbbf24", bg: "#0f172a", text: "#f8fafc" },
    };

    const TEMPLATE_ID_KEY = "nahsan_template_id";
    const LEGACY_TEMPLATE_KEY = "svsAiTemplate";

    function getCatalog() {
      return window.NahsanTemplates || null;
    }

    function normalizeTemplateId(value) {
      const catalog = getCatalog();
      return catalog ? catalog.normalizeTemplateId(value) : String(value || "Modern Minimalist");
    }

    function ensureTemplateOptions() {
      const catalog = getCatalog();
      if (!templateSelector || !catalog || !Array.isArray(catalog.templates)) return;

      // Populate only when the selector is still the small legacy list.
      if (templateSelector.options.length >= catalog.templates.length) return;

      const rawSelected =
        localStorage.getItem(TEMPLATE_ID_KEY) ||
        templateSelector.value ||
        localStorage.getItem(LEGACY_TEMPLATE_KEY) ||
        "";
      const selected = normalizeTemplateId(rawSelected);

      templateSelector.innerHTML = catalog.templates
        .map((tmpl) => `<option value="${tmpl.id}">${tmpl.name}</option>`)
        .join("");

      templateSelector.value = selected;
    }

    function persistTemplateSelection(templateId) {
      const catalog = getCatalog();
      const normalized = normalizeTemplateId(templateId);
      localStorage.setItem(TEMPLATE_ID_KEY, normalized);
      if (catalog) {
        localStorage.setItem(LEGACY_TEMPLATE_KEY, catalog.getTemplate(normalized).name);
      } else {
        localStorage.setItem(LEGACY_TEMPLATE_KEY, normalized);
      }
      return normalized;
    }

    function escapeHtml(text = "") {
      return String(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
    }

    function currentTheme() {
      const catalog = getCatalog();
      if (catalog) {
        const theme = catalog.getTheme(templateSelector?.value || localStorage.getItem(TEMPLATE_ID_KEY) || "");
        return {
          accent: theme.accent,
          bg: theme.surface,
          text: theme.text,
        };
      }

      return previewTheme[templateSelector?.value] || previewTheme["Modern Minimalist"];
    }

    function getTextValue(id) {
      return document.getElementById(id)?.value?.trim() || "";
    }

    function getSectionItems(containerSelector, mapper) {
      return Array.from(document.querySelectorAll(containerSelector)).map(mapper);
    }

    function collectBuilderState() {
      const rawTemplate =
        templateSelector?.value ||
        localStorage.getItem(TEMPLATE_ID_KEY) ||
        localStorage.getItem(LEGACY_TEMPLATE_KEY) ||
        "Modern Minimalist";
      const normalizedTemplate = normalizeTemplateId(rawTemplate);

      return {
        template: normalizedTemplate,
        zoom: zoomSelector?.value || "0.75",
        fullName: getTextValue("user-full-name"),
        email: getTextValue("user-email"),
        phone: getTextValue("user-phone"),
        location: getTextValue("user-location"),
        linkedin: getTextValue("user-linkedin"),
        github: getTextValue("user-github"),
        summary: getTextValue("user-summary"),
        skills: getTextValue("user-skills"),
        certs: getTextValue("user-certs"),
        languages: getTextValue("user-languages"),
        jobDesc: getTextValue("job-desc"),
        education: getSectionItems("#education-list .section-item", (item) => ({
          school: item.querySelector(".edu-school")?.value?.trim() || "",
          degree: item.querySelector(".edu-degree")?.value?.trim() || "",
          years: item.querySelector(".edu-years")?.value?.trim() || "",
          gpa: item.querySelector(".edu-gpa")?.value?.trim() || "",
        })),
        experience: getSectionItems("#experience-list .section-item", (item) => ({
          role: item.querySelector(".exp-role")?.value?.trim() || "",
          company: item.querySelector(".exp-company")?.value?.trim() || "",
          dates: item.querySelector(".exp-dates")?.value?.trim() || "",
          desc: item.querySelector(".exp-desc")?.value?.trim() || "",
        })),
        projects: getSectionItems("#projects-list .section-item", (item) => ({
          name: item.querySelector(".proj-name")?.value?.trim() || "",
          tools: item.querySelector(".proj-tools")?.value?.trim() || "",
          link: item.querySelector(".proj-link")?.value?.trim() || "",
          desc: item.querySelector(".proj-desc")?.value?.trim() || "",
        })),
        generatedResume: lastGeneratedResume,
        dirtyAfterGenerate: isDirtyAfterGenerate,
      };
    }

    function structuredUserInfo(data) {
      const education = data.education
        .filter((item) => item.school || item.degree)
        .map((item) => `${item.degree || "Degree"} at ${item.school || "Institution"}${item.years ? ` (${item.years})` : ""}${item.gpa ? ` — ${item.gpa}` : ""}`)
        .join("\n\n");

      const experience = data.experience
        .filter((item) => item.role || item.company || item.desc)
        .map((item) => `Role: ${item.role}\nCompany: ${item.company}\nDuration: ${item.dates}\nAchievements: ${item.desc}`)
        .join("\n\n");

      const projects = data.projects
        .filter((item) => item.name || item.desc)
        .map((item) => `Project: ${item.name}\nTools: ${item.tools}\nDescription: ${item.desc}${item.link ? `\nLink: ${item.link}` : ""}`)
        .join("\n\n");

      return `
NAME: ${data.fullName}
EMAIL: ${data.email}
${data.phone ? `PHONE: ${data.phone}` : ""}
${data.location ? `LOCATION: ${data.location}` : ""}
${data.linkedin ? `LINKEDIN: ${data.linkedin}` : ""}
${data.github ? `GITHUB/PORTFOLIO: ${data.github}` : ""}

${data.summary ? `PROFESSIONAL SUMMARY:\n${data.summary}` : ""}

EDUCATION:
${education}

WORK EXPERIENCE:
${experience}

PROJECTS:
${projects}

SKILLS:
${data.skills}

${data.certs ? `CERTIFICATIONS & AWARDS:\n${data.certs}` : ""}
${data.languages ? `LANGUAGES:\n${data.languages}` : ""}
    `.trim();
    }

    function deriveKeywords(text, limit = 10) {
      const stopWords = new Set(["the", "and", "for", "with", "that", "this", "your", "you", "our", "are", "from", "have", "will", "role", "skills", "experience"]);
      const counts = new Map();
      (text.toLowerCase().match(/[a-z][a-z0-9.+#/-]{2,}/g) || []).forEach((word) => {
        if (stopWords.has(word)) return;
        counts.set(word, (counts.get(word) || 0) + 1);
      });
      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([word]) => word)
        .slice(0, limit);
    }

    function updateJobMatchPanel(data) {
      const keywords = deriveKeywords(data.jobDesc, 8);
      if (!keywords.length) {
        matchPanel.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
          <div>
            <div style="font-size:0.78rem;font-weight:800;color:var(--primary-light);text-transform:uppercase;letter-spacing:0.08em;">Job Match Preview</div>
            <div style="margin-top:4px;font-size:0.88rem;color:var(--text-muted);">Paste a job description to get instant keyword coverage and targeting suggestions before full ATS analysis.</div>
          </div>
          <div style="font-size:1.3rem;">🎯</div>
        </div>
      `;
        return;
      }

      const haystack = [data.summary, data.skills, ...data.experience.map((item) => item.desc), ...data.projects.map((item) => item.desc)].join(" ").toLowerCase();
      const matched = keywords.filter((keyword) => haystack.includes(keyword));
      const missing = keywords.filter((keyword) => !haystack.includes(keyword));
      const score = Math.max(18, Math.min(96, Math.round((matched.length / keywords.length) * 100)));

      matchPanel.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start;flex-wrap:wrap;">
        <div>
          <div style="font-size:0.78rem;font-weight:800;color:var(--primary-light);text-transform:uppercase;letter-spacing:0.08em;">Job Match Preview</div>
          <div style="margin-top:4px;font-size:1.45rem;font-weight:900;color:#fff;">${score}%</div>
          <div style="margin-top:2px;font-size:0.82rem;color:var(--text-muted);">${matched.length} matched keywords · ${missing.length} missing signals</div>
        </div>
        <div style="flex:1;min-width:220px;">
          <div style="font-size:0.76rem;color:var(--text-muted);margin-bottom:8px;">Top matched keywords</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
            ${(matched.length ? matched : ["none yet"]).map((item) => `<span style="font-size:0.72rem;padding:4px 9px;border-radius:999px;background:rgba(13,148,136,0.16);color:#5eead4;font-weight:700;">${escapeHtml(item)}</span>`).join("")}
          </div>
          <div style="font-size:0.76rem;color:var(--text-muted);margin-bottom:8px;">Keywords to add</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${(missing.length ? missing.slice(0, 5) : ["strong coverage"]).map((item) => `<span style="font-size:0.72rem;padding:4px 9px;border-radius:999px;background:rgba(244,63,94,0.12);color:#fda4af;font-weight:700;">${escapeHtml(item)}</span>`).join("")}
          </div>
        </div>
      </div>
    `;
    }

    function renderPreview(data) {
      if (lastGeneratedResume && !isDirtyAfterGenerate) {
        resumeContent.innerHTML = lastGeneratedResume;
        return;
      }

      const theme = currentTheme();
      const summary = data.summary || "Add a short summary to define your profile, direction, and strongest capabilities.";
      const education = data.education.filter((item) => item.school || item.degree);
      const experience = data.experience.filter((item) => item.role || item.company || item.desc);
      const projects = data.projects.filter((item) => item.name || item.desc);
      const skills = data.skills ? data.skills.split(/[\n,|]/).map((item) => item.trim()).filter(Boolean) : [];
      const muted = theme.text === "#f8fafc" ? "#cbd5e1" : "#475569";
      const bodyText = theme.text === "#f8fafc" ? "#e2e8f0" : "#273244";
      const headingText = theme.text === "#f8fafc" ? "#f8fafc" : "#101827";
      const accentSoft = `${theme.accent}12`;
      const accentLine = `${theme.accent}38`;
      const contact = [data.email, data.phone, data.location, data.linkedin, data.github]
        .filter(Boolean)
        .join(" | ") || "email@example.com | +91 00000 00000 | City, Country";

      resumeContent.innerHTML = `
      <div style="font-family:Inter,Arial,sans-serif;background:${theme.bg};color:${theme.text};padding:15mm;min-height:297mm;box-sizing:border-box;position:relative;overflow:hidden;">
        <div style="position:absolute;top:0;left:0;right:0;height:5mm;background:linear-gradient(90deg,${theme.accent},${accentSoft},transparent);"></div>
        <header style="display:grid;grid-template-columns:1fr auto;gap:14mm;align-items:start;padding-bottom:8mm;border-bottom:1.5px solid ${accentLine};break-inside:avoid;">
          <div>
            <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:${theme.accent};margin-bottom:3mm;">Professional Resume</div>
            <h1 style="margin:0;font-size:30px;line-height:1.02;color:${headingText};font-weight:900;letter-spacing:0;">${escapeHtml(data.fullName || "YOUR NAME")}</h1>
            <div style="margin-top:3mm;font-size:10.5px;line-height:1.55;color:${muted};font-weight:650;">
              ${escapeHtml(contact)}
            </div>
          </div>
          <div style="min-width:34mm;text-align:right;">
            <div style="display:inline-block;padding:3mm 4mm;border:1px solid ${accentLine};background:${accentSoft};color:${theme.accent};font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;border-radius:4px;">ATS Ready</div>
          </div>
        </header>

        <section style="margin-top:7mm;padding:5mm 6mm;border:1px solid ${accentLine};background:${accentSoft};break-inside:avoid;">
          <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:${theme.accent};font-weight:900;">Professional Summary</h2>
          <p style="margin:0;font-size:11.5px;line-height:1.62;color:${bodyText};">${escapeHtml(summary)}</p>
        </section>

        <main style="display:grid;grid-template-columns:1.18fr 0.82fr;gap:8mm;margin-top:7mm;align-items:start;">
          <div style="display:grid;gap:6mm;">
            <section style="break-inside:avoid;">
              <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:${theme.accent};border-bottom:1px solid ${accentLine};padding-bottom:2mm;font-weight:900;">Experience</h2>
              <div style="display:grid;gap:4mm;">
                ${(experience.length ? experience : [{ role: "Role Title", company: "Company", dates: "Dates", desc: "Add experience details to preview stronger resume bullets." }]).map((item) => `
                  <article style="break-inside:avoid;">
                    <div style="display:flex;justify-content:space-between;gap:8mm;align-items:flex-start;">
                      <div>
                        <div style="font-size:12px;font-weight:900;color:${headingText};">${escapeHtml(item.role || "Role Title")}</div>
                        <div style="font-size:10.5px;color:${muted};margin-top:1mm;">${escapeHtml(item.company || "")}</div>
                      </div>
                      <div style="font-size:9.5px;color:${theme.accent};font-weight:800;text-align:right;white-space:nowrap;">${escapeHtml(item.dates || "")}</div>
                    </div>
                    <p style="margin:2mm 0 0;font-size:10.7px;line-height:1.6;color:${bodyText};">${escapeHtml(item.desc || "Add achievement-focused bullets here.")}</p>
                  </article>
                `).join("")}
              </div>
            </section>

            <section style="break-inside:avoid;">
              <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:${theme.accent};border-bottom:1px solid ${accentLine};padding-bottom:2mm;font-weight:900;">Projects</h2>
              <div style="display:grid;gap:4mm;">
                ${(projects.length ? projects : [{ name: "Project Name", tools: "Tools", desc: "Describe a project, the tools you used, and the result." }]).map((item) => `
                  <article style="break-inside:avoid;">
                    <div style="font-size:12px;font-weight:900;color:${headingText};">${escapeHtml(item.name || "Project Name")}</div>
                    <div style="font-size:9.5px;color:${theme.accent};font-weight:800;margin-top:1mm;">${escapeHtml([item.tools, item.link].filter(Boolean).join(" | "))}</div>
                    <p style="margin:2mm 0 0;font-size:10.7px;line-height:1.6;color:${bodyText};">${escapeHtml(item.desc || "Describe what you built and the impact.")}</p>
                  </article>
                `).join("")}
              </div>
            </section>
          </div>

          <aside style="display:grid;gap:6mm;">
            <section style="break-inside:avoid;">
              <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:${theme.accent};border-bottom:1px solid ${accentLine};padding-bottom:2mm;font-weight:900;">Skills</h2>
              <div style="display:flex;flex-wrap:wrap;gap:2mm;">
                ${(skills.length ? skills : ["React", "Python", "Problem Solving"]).slice(0, 16).map((item) => `<span style="font-size:9.5px;font-weight:800;padding:1.8mm 2.8mm;border-radius:4px;background:${accentSoft};color:${theme.accent};border:1px solid ${accentLine};">${escapeHtml(item)}</span>`).join("")}
              </div>
            </section>

            <section style="break-inside:avoid;">
              <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:${theme.accent};border-bottom:1px solid ${accentLine};padding-bottom:2mm;font-weight:900;">Education</h2>
              <div style="display:grid;gap:3mm;font-size:10.5px;line-height:1.55;color:${bodyText};">
                ${(education.length ? education : [{ degree: "Degree", school: "University", years: "Year - Year" }]).map((item) => `<div style="break-inside:avoid;"><strong style="display:block;color:${headingText};font-size:11px;">${escapeHtml(item.degree || "Degree")}</strong><span>${escapeHtml(item.school || "Institution")}</span>${item.years ? `<span style="display:block;color:${muted};">${escapeHtml(item.years)}</span>` : ""}${item.gpa ? `<span style="display:block;color:${muted};">${escapeHtml(item.gpa)}</span>` : ""}</div>`).join("")}
              </div>
            </section>

            ${(data.certs || data.languages) ? `
              <section style="break-inside:avoid;">
                <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:${theme.accent};border-bottom:1px solid ${accentLine};padding-bottom:2mm;font-weight:900;">Additional Details</h2>
                <p style="margin:0;font-size:10.5px;line-height:1.6;color:${bodyText};">${escapeHtml([data.certs, data.languages].filter(Boolean).join(" | "))}</p>
              </section>
            ` : ""}
          </aside>
        </main>

        ${isDirtyAfterGenerate ? `<div style="margin-top:7mm;padding:3mm 4mm;border-radius:4px;background:rgba(244,63,94,0.10);border:1px solid rgba(244,63,94,0.16);font-size:10px;font-weight:800;color:#be123c;">The form changed after your last generation. Re-run Generate to refresh the final document.</div>` : ""}
      </div>
    `;
    }

    function updateDraftMeta(updatedAt = null) {
      const state = collectBuilderState();
      const lastSaved = updatedAt || NahsanRuntime.getDraft(BUILDER_DRAFT_KEY)?.updated_at;
      const stamp = lastSaved ? new Date(lastSaved).toLocaleString() : "Not saved yet";
      draftMeta.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;">
        <div>
          <strong style="display:block;color:#fff;font-size:0.82rem;">Workspace Status</strong>
          <span>Draft autosaves locally while you type. Runtime: ${NahsanRuntime.mode} mode.</span>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:700;color:#5eead4;">${isDirtyAfterGenerate ? "Needs regeneration" : "In sync"}</div>
          <div>Last autosave: ${stamp}</div>
        </div>
      </div>
    `;
    }

    function saveWorkspaceDraft() {
      NahsanRuntime.saveDraft(BUILDER_DRAFT_KEY, collectBuilderState());
      updateDraftMeta();
    }

    function restoreSection(containerId, items, fillRow) {
      const container = document.getElementById(containerId);
      if (!container) return;
      const template = container.querySelector(".section-item");
      if (!template) return;
      container.innerHTML = "";

      const normalizedItems = items && items.length ? items : [{}];
      normalizedItems.forEach((item) => {
        const clone = template.cloneNode(true);
        clone.querySelectorAll("input, textarea").forEach((el) => {
          el.value = "";
        });
        fillRow(clone, item);
        container.appendChild(clone);
      });
    }

    function restoreDraft() {
      ensureTemplateOptions();
      const draft = NahsanRuntime.getDraft(BUILDER_DRAFT_KEY);
      if (!draft) {
        const restored = persistTemplateSelection(
          localStorage.getItem(TEMPLATE_ID_KEY) ||
          localStorage.getItem(LEGACY_TEMPLATE_KEY) ||
          templateSelector?.value ||
          "apex-teal"
        );
        if (templateSelector) templateSelector.value = restored;
        updateDraftMeta();
        updateJobMatchPanel(collectBuilderState());
        renderPreview(collectBuilderState());
        return;
      }

      [
        ["user-full-name", draft.fullName],
        ["user-email", draft.email],
        ["user-phone", draft.phone],
        ["user-location", draft.location],
        ["user-linkedin", draft.linkedin],
        ["user-github", draft.github],
        ["user-summary", draft.summary],
        ["user-skills", draft.skills],
        ["user-certs", draft.certs],
        ["user-languages", draft.languages],
        ["job-desc", draft.jobDesc],
      ].forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.value = value || "";
      });

      restoreSection("education-list", draft.education, (row, item) => {
        row.querySelector(".edu-school").value = item.school || "";
        row.querySelector(".edu-degree").value = item.degree || "";
        row.querySelector(".edu-years").value = item.years || "";
        row.querySelector(".edu-gpa").value = item.gpa || "";
      });

      restoreSection("experience-list", draft.experience, (row, item) => {
        row.querySelector(".exp-role").value = item.role || "";
        row.querySelector(".exp-company").value = item.company || "";
        row.querySelector(".exp-dates").value = item.dates || "";
        row.querySelector(".exp-desc").value = item.desc || "";
      });

      restoreSection("projects-list", draft.projects, (row, item) => {
        row.querySelector(".proj-name").value = item.name || "";
        row.querySelector(".proj-tools").value = item.tools || "";
        row.querySelector(".proj-link").value = item.link || "";
        row.querySelector(".proj-desc").value = item.desc || "";
      });

      if (templateSelector) {
        const restored = persistTemplateSelection(
          draft.template ||
          localStorage.getItem(TEMPLATE_ID_KEY) ||
          localStorage.getItem(LEGACY_TEMPLATE_KEY) ||
          templateSelector.value
        );
        templateSelector.value = restored;
      }
      if (zoomSelector && draft.zoom) {
        zoomSelector.value = draft.zoom;
        resumeContainer.style.transform = `scale(${draft.zoom})`;
      }

      lastGeneratedResume = draft.generatedResume || "";
      isDirtyAfterGenerate = Boolean(draft.dirtyAfterGenerate);

      if (lastGeneratedResume) {
        resumeContent.innerHTML = lastGeneratedResume;
      } else {
        renderPreview(collectBuilderState());
      }

      updateDraftMeta(draft.updated_at);
      updateJobMatchPanel(collectBuilderState());
    }

    function updateStrength() {
      const inputs = Array.from(
        document.querySelectorAll("#resume-form input, #resume-form textarea")
      );
      const filled = inputs.filter((i) => i.value.trim().length > 0).length;
      const total = inputs.length;
      const percent = Math.round((filled / total) * 100) || 0;

      const bar = document.getElementById("strength-bar");
      const val = document.getElementById("strength-val");
      if (bar) bar.style.width = `${percent}%`;
      if (val) val.textContent = `${percent}%`;

      if (bar) {
        if (percent < 30) bar.style.background = "#f43f5e";
        else if (percent < 70) bar.style.background = "#fbbf24";
        else bar.style.background = "var(--primary-light, #2dd4bf)";
      }

      if (typeof updateWizardProgress === "function") updateWizardProgress();
    }

    const debouncedStateRefresh = debounce(() => {
      const data = collectBuilderState();
      updateStrength();
      updateJobMatchPanel(data);
      renderPreview(data);
      saveWorkspaceDraft();
    }, 300);

    function markDirtyAndRefresh() {
      if (lastGeneratedResume) isDirtyAfterGenerate = true;
      debouncedStateRefresh();
    }

    function previewUploadedText(text) {
      const summaryEl = document.getElementById("user-summary");
      if (summaryEl && !summaryEl.value.trim()) summaryEl.value = text;
      markDirtyAndRefresh();
    }

    fileUpload?.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      fileName.textContent = `📄 ${file.name}`;
      fileName.classList.remove("hidden");

      try {
        const text = await file.text();
        previewUploadedText(text);
        showToast("File loaded into the workspace.", "success");
      } catch (err) {
        showToast("Could not read file: " + err.message, "error");
      }
    });

    uploadZone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = "var(--primary)";
      uploadZone.style.background = "rgba(13,148,136,.05)";
    });

    uploadZone?.addEventListener("dragleave", () => {
      uploadZone.style.borderColor = "";
      uploadZone.style.background = "";
    });

    uploadZone?.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = "";
      uploadZone.style.background = "";
      if (e.dataTransfer.files.length) {
        fileUpload.files = e.dataTransfer.files;
        fileUpload.dispatchEvent(new Event("change"));
      }
    });

    uploadZone?.addEventListener("click", () => fileUpload.click());

    templateSelector?.addEventListener("change", () => {
      const normalized = persistTemplateSelection(templateSelector.value);
      templateSelector.value = normalized;
      isDirtyAfterGenerate = Boolean(lastGeneratedResume);
      renderPreview(collectBuilderState());
      saveWorkspaceDraft();
    });

    zoomSelector?.addEventListener("change", (e) => {
      resumeContainer.style.transform = `scale(${e.target.value})`;
      saveWorkspaceDraft();
    });

    resumeForm.addEventListener("input", markDirtyAndRefresh);
    resumeForm.addEventListener("change", markDirtyAndRefresh);

    window.copyResumeText = function copyResumeText() {
      const text = resumeContent.innerText;
      navigator.clipboard.writeText(text).then(() => {
        showToast("Resume text copied to clipboard!", "success");
      });
    };

    document.getElementById("generate-btn")?.addEventListener("click", async (e) => {
      e.preventDefault();

      if (!resumeForm.checkValidity()) {
        resumeForm.reportValidity();
        return;
      }

      const state = collectBuilderState();
      if (!state.fullName) {
        showToast("Please enter your name.", "error");
        return;
      }

      genText.classList.add("hidden");
      genLoader.classList.remove("hidden");
      resumeContent.innerHTML = `
      <div style="text-align:center; padding: 3rem; color: #999;">
        <div class="loader" style="margin: 0 auto 16px; width:28px; height:28px; border-color: rgba(13,148,136,.2); border-top-color: #0d9488;"></div>
        <p style="font-weight:600;">Generating your document...</p>
        <p style="font-size:0.85rem;margin-top:8px;color:#bbb;">Building a polished resume from your current inputs</p>
      </div>`;

      try {
        const htmlResume = await generateResume(
          structuredUserInfo(state),
          state.jobDesc,
          resumeContent,
          state.template
        );
        lastGeneratedResume = htmlResume;
        isDirtyAfterGenerate = false;
        saveWorkspaceDraft();
        updateDraftMeta();
        showToast("Resume generated successfully!", "success");
      } catch (error) {
        resumeContent.innerHTML = `
        <div style="text-align:center; padding: 3rem; color: #f87171;">
          <p style="font-size:1.5rem; margin-bottom:8px;">⚠</p>
          <p>Generation failed: ${escapeHtml(error.message)}</p>
        </div>`;
        showToast("Generation failed: " + error.message, "error");
      } finally {
        genText.classList.remove("hidden");
        genLoader.classList.add("hidden");
      }
    });

    const magicSummaryBtn = document.getElementById("magic-summary-btn");
    if (magicSummaryBtn) {
      magicSummaryBtn.addEventListener("click", async () => {
        const fullName = getTextValue("user-full-name");
        const skills = getTextValue("user-skills");
        const jobDesc = getTextValue("job-desc");

        if (!fullName && !skills) {
          showToast("Please fill in some details first.", "error");
          return;
        }

        magicSummaryBtn.disabled = true;
        magicSummaryBtn.textContent = "✨ Generating...";

        try {
          const text = await generateProfessionalSummary(fullName, skills, jobDesc);
          document.getElementById("user-summary").value = text.trim();
          isDirtyAfterGenerate = Boolean(lastGeneratedResume);
          debouncedStateRefresh();
          showToast("Summary generated!", "success");
        } catch (err) {
          showToast("Summary generation failed: " + err.message, "error");
        } finally {
          magicSummaryBtn.disabled = false;
          magicSummaryBtn.textContent = "✨ Generate Summary";
        }
      });
    }

    const magicExpandBtn = document.getElementById("magic-expand-btn");
    if (magicExpandBtn) {
      magicExpandBtn.addEventListener("click", async () => {
        const expDescs = Array.from(document.querySelectorAll(".exp-desc"));
        const lastDescEl = expDescs[expDescs.length - 1];
        const text = lastDescEl?.value.trim();

        if (!text) {
          showToast("Please enter some work experience description to rewrite.", "error");
          return;
        }

        magicExpandBtn.disabled = true;
        magicExpandBtn.innerHTML = '<span class="loader" style="width:14px;height:14px;border-width:2px;display:inline-block"></span> Rewriting...';

        try {
          lastDescEl.value = await rewriteExperienceText(text);
          isDirtyAfterGenerate = Boolean(lastGeneratedResume);
          debouncedStateRefresh();
          showToast("Experience rewritten with stronger resume language.", "success");
        } catch (err) {
          showToast("Magic expansion failed: " + err.message, "error");
        } finally {
          magicExpandBtn.disabled = false;
          magicExpandBtn.innerHTML = "✨ Professional Rewrite Experience";
        }
      });
    }

    document.getElementById("improve-btn")?.addEventListener("click", async () => {
      if (!lastGeneratedResume) {
        showToast("No resume to improve yet.", "error");
        return;
      }

      const instructions = prompt("Any specific improvements? (Leave blank for general optimization)");
      resumeContent.innerHTML = `
      <div style="text-align:center; padding: 3rem; color: #999;">
        <div class="loader" style="margin: 0 auto 16px; width:28px; height:28px; border-color: rgba(13,148,136,.2); border-top-color: #0d9488;"></div>
        <p style="font-weight:600;">Improving your resume...</p>
      </div>`;

      try {
        lastGeneratedResume = await improveResume(lastGeneratedResume, instructions || "", resumeContent);
        isDirtyAfterGenerate = false;
        saveWorkspaceDraft();
        showToast("Resume improved!", "success");
      } catch (error) {
        resumeContent.innerHTML = lastGeneratedResume;
        showToast("Improvement failed: " + error.message, "error");
      }
    });

    document.getElementById("ats-btn")?.addEventListener("click", async () => {
      const state = collectBuilderState();
      if (!state.jobDesc) {
        showToast("Please provide a job description for ATS analysis.", "error");
        return;
      }
      if (!lastGeneratedResume) {
        showToast("Please generate a resume first for ATS analysis.", "error");
        return;
      }

      const atsResults = document.getElementById("ats-results");
      const atsContent = document.getElementById("ats-content");
      atsResults.classList.remove("hidden");
      atsContent.innerHTML = `
      <div style="text-align:center;padding:1rem;">
        <div class="loader" style="margin:0 auto;border-color:rgba(13,148,136,.2);border-top-color:#2dd4bf;"></div>
      </div>`;

      try {
        await analyzeATSScore(lastGeneratedResume, state.jobDesc, atsContent);
        showToast("ATS analysis complete!", "success");
      } catch (error) {
        atsContent.innerHTML = `<p style="color:#f87171;">Analysis failed: ${escapeHtml(error.message)}</p>`;
        showToast("ATS analysis failed", "error");
      }
    });

    document.getElementById("download-btn")?.addEventListener("click", () => {
      const element = document.getElementById("resume-output-container");
      if (typeof html2pdf === "undefined") {
        showToast("PDF export library is unavailable right now.", "error");
        return;
      }

      const opt = {
        margin: 0,
        filename: "Nahsan_Resume.pdf",
        image: { type: "jpeg", quality: 1 },
        html2canvas: {
          scale: 2.5,
          useCORS: true,
          backgroundColor: "#ffffff",
          scrollX: 0,
          scrollY: 0,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] },
      };

      showToast("Generating PDF...", "info");
      document.body.classList.add("exporting-pdf");
      html2pdf()
        .set(opt)
        .from(element)
        .save()
        .then(() => showToast("PDF downloaded!", "success"))
        .catch((err) => showToast("PDF error: " + err.message, "error"))
        .finally(() => document.body.classList.remove("exporting-pdf"));
    });

    document.getElementById("save-btn")?.addEventListener("click", async () => {
      if (!lastGeneratedResume) {
        showToast("No resume to save.", "error");
        return;
      }

      const user = await checkAuth();
      if (!user) return;

      const saveBtn = document.getElementById("save-btn");
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";

      try {
        const state = collectBuilderState();
        await NahsanRuntime.saveResumeRecord({
          user_id: user.id,
          resume_text: lastGeneratedResume,
          title: `${state.fullName || "Resume"} — ${(getCatalog()?.getTemplate(state.template)?.name) || state.template}`,
          template: state.template,
          source: "builder",
        });

        showToast("Resume saved to your dashboard!", "success");
      } catch (error) {
        showToast("Save failed: " + error.message, "error");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "💾 Save Draft";
      }
    });

    ensureTemplateOptions();
    restoreDraft();
    updateStrength();
  }
})();
