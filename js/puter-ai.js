// ============================================================
// Nahsan — AI Layer with realistic local fallback generation
// ============================================================

(function initNahsanAI() {
  if (window.NahsanAILoaded) return;
  window.NahsanAILoaded = true;

const ENGINE_SYSTEM_PROMPT = `You are Nahsan, a world-class resume architect and professional writer.
Your goal is to transform raw user data into a professional, ATS-optimized masterpiece that looks like a premium Canva template.

STRICT CONTENT RULES:
1. PROFESSIONAL SUMMARY: Exactly 2-3 lines. MUST mention target role, key achievements, and top 2 technical skills.
2. SECTION ORDER: 1. Header, 2. Summary, 3. Education, 4. Skills, 5. Projects, 6. Certifications, 7. Experience (if any), 8. Languages.
3. SKILLS GRID: Group into (Languages, Web, ML/AI, Tools, Databases). Use a grid or pill-based layout if possible.
4. QUANTIFY: Use action verbs (Built, Developed, Optimized) and include metrics/results.
5. ONE PAGE: Content must fit on a single A4 page. Keep it tight.
6. PDF READY: Use an A4-safe root wrapper with min-height:297mm, box-sizing:border-box, 14-16mm padding, no shadows, no transforms, and print-safe colors.
7. VISUAL QUALITY: Make the document elegant with strong hierarchy, subtle accent dividers, clean spacing, and no oversized empty margins.
8. Return ONLY semantic HTML using inline CSS.`;

const ATS_SYSTEM_PROMPT = `You are an ATS (Applicant Tracking System) analysis expert.
Analyze resumes against job descriptions and provide:
1. An ATS compatibility score out of 100
2. Missing keywords from the job description
3. Section-by-section improvement suggestions
4. A rewritten optimized version of weak sections
Format your response in professional HTML with clear headings and bullet points.`;

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "have", "will",
  "role", "team", "work", "years", "year", "using", "build", "built", "need", "needs",
  "our", "their", "they", "them", "you", "are", "who", "all", "any", "but", "not",
  "job", "description", "candidate", "experience", "preferred", "required", "strong",
  "ability", "skills", "skill", "responsible", "professional", "plus", "more", "than",
  "can", "able", "across", "within", "through", "over", "under", "good", "great"
]);

const ACTION_REPLACEMENTS = [
  [/responsible for/gi, "Owned"],
  [/worked on/gi, "Built"],
  [/helped/gi, "Supported"],
  [/involved in/gi, "Contributed to"],
  [/did/gi, "Executed"],
  [/made/gi, "Delivered"],
  [/used/gi, "Applied"],
  [/worked with/gi, "Collaborated with"],
];

const TEMPLATE_THEMES = {
  "Modern Minimalist": { accent: "#0d9488", accentSoft: "rgba(13,148,136,0.10)", text: "#14213d", surface: "#ffffff", divider: "rgba(13,148,136,0.25)", font: "Inter, Arial, sans-serif" },
  "ATS Optimized": { accent: "#111111", accentSoft: "#f4f4f4", text: "#111111", surface: "#ffffff", divider: "#d4d4d4", font: "Arial, Helvetica, sans-serif" },
  "Google Style": { accent: "#4285F4", accentSoft: "rgba(66,133,244,0.10)", text: "#1f2937", surface: "#ffffff", divider: "rgba(66,133,244,0.20)", font: "Inter, Arial, sans-serif" },
  "Creative Glass": { accent: "#7c3aed", accentSoft: "rgba(124,58,237,0.10)", text: "#1f2937", surface: "#ffffff", divider: "rgba(124,58,237,0.18)", font: "Inter, Arial, sans-serif" },
  "Software Engineer": { accent: "#10b981", accentSoft: "rgba(16,185,129,0.10)", text: "#0f172a", surface: "#ffffff", divider: "rgba(16,185,129,0.20)", font: "'IBM Plex Sans', Inter, Arial, sans-serif" },
  "Executive Leadership": { accent: "#1e293b", accentSoft: "rgba(251,191,36,0.12)", text: "#172033", surface: "#ffffff", divider: "rgba(30,41,59,0.18)", font: "Georgia, 'Times New Roman', serif" },
  "Design Portfolio": { accent: "#ec4899", accentSoft: "rgba(236,72,153,0.10)", text: "#1f2937", surface: "#ffffff", divider: "rgba(236,72,153,0.18)", font: "Inter, Arial, sans-serif" },
  "Consultant Pro": { accent: "#334155", accentSoft: "rgba(51,65,85,0.08)", text: "#1f2937", surface: "#ffffff", divider: "rgba(51,65,85,0.16)", font: "Inter, Arial, sans-serif" },
  "Startup Hustler": { accent: "#22c55e", accentSoft: "rgba(34,197,94,0.10)", text: "#0f172a", surface: "#ffffff", divider: "rgba(34,197,94,0.18)", font: "Inter, Arial, sans-serif" },
  "Academic Researcher": { accent: "#3f3f46", accentSoft: "rgba(63,63,70,0.08)", text: "#1c1c1c", surface: "#ffffff", divider: "rgba(63,63,70,0.16)", font: "Georgia, 'Times New Roman', serif" },
  "Luxury Dark": { accent: "#fbbf24", accentSoft: "rgba(251,191,36,0.14)", text: "#f8fafc", surface: "#0f172a", divider: "rgba(251,191,36,0.22)", font: "Inter, Arial, sans-serif", dark: true },
};

function getTemplateTheme(template) {
  const catalog = window.NahsanTemplates;
  if (catalog) {
    const theme = catalog.getTheme(template);
    return {
      accent: theme.accent,
      accentSoft: theme.accentSoft,
      text: theme.text,
      surface: theme.surface,
      divider: theme.divider,
      font: theme.font,
      dark: Boolean(theme.dark),
    };
  }

  return TEMPLATE_THEMES[template] || TEMPLATE_THEMES["Modern Minimalist"];
}

function escapeHtml(text = "") {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function plainText(value = "") {
  if (typeof value !== "string") return "";
  if (!/[<>]/.test(value)) return value.trim();
  return NahsanRuntime.stripHtml(value);
}

function splitItems(text = "") {
  return text
    .split(/[\n,|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function dedupe(items = []) {
  return [...new Set(items.filter(Boolean))];
}

function humanizeRole(jobDesc = "", summary = "") {
  const fromSummary = summary.match(/([A-Za-z][A-Za-z/&\-\s]{3,40})/);
  if (fromSummary) return fromSummary[1].trim();
  const jobLine = jobDesc.split(/\r?\n/).find((line) => line.trim());
  if (!jobLine) return "Professional";
  const cleaned = jobLine.replace(/^job title[:\s-]*/i, "").trim();
  return cleaned.split(/[.,]| at /i)[0].trim().slice(0, 60) || "Professional";
}

function normalizeSentence(text = "") {
  let value = text.trim().replace(/^[•\-–]\s*/, "");
  ACTION_REPLACEMENTS.forEach(([pattern, replacement]) => {
    value = value.replace(pattern, replacement);
  });
  if (!value) return "";
  value = value.charAt(0).toUpperCase() + value.slice(1);
  if (!/[.!?]$/.test(value)) value += ".";
  return value;
}

function bulletize(text = "", max = 3) {
  const segments = text
    .split(/\n|(?<=[.!?])\s+/)
    .map(normalizeSentence)
    .filter(Boolean);

  if (!segments.length) {
    return [
      "Delivered work with clear ownership, collaboration, and reliable follow-through.",
    ];
  }

  return dedupe(segments).slice(0, max);
}

function extractKeywords(jobDesc = "", limit = 12) {
  const words = (jobDesc.toLowerCase().match(/[a-z][a-z0-9.+#/-]{2,}/g) || [])
    .filter((word) => !STOP_WORDS.has(word));

  const freq = new Map();
  words.forEach((word) => freq.set(word, (freq.get(word) || 0) + 1));

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([word]) => word)
    .slice(0, limit);
}

function parseStructuredUserInfo(userInfo = "") {
  const raw = {};
  const inlineKeys = new Set([
    "NAME",
    "EMAIL",
    "PHONE",
    "LOCATION",
    "LINKEDIN",
    "GITHUB/PORTFOLIO",
  ]);

  let currentKey = null;

  userInfo.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentKey && Array.isArray(raw[currentKey])) raw[currentKey].push("");
      return;
    }

    const match = trimmed.match(/^([A-Z/& ]+):\s*(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim();

      if (inlineKeys.has(key)) {
        raw[key] = value;
        currentKey = null;
      } else {
        raw[key] = value ? [value] : [];
        currentKey = key;
      }
      return;
    }

    if (currentKey) raw[currentKey].push(trimmed);
  });

  const blockify = (value) =>
    (Array.isArray(value) ? value.join("\n") : value || "")
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .filter(Boolean);

  return {
    name: raw.NAME || "Your Name",
    email: raw.EMAIL || "",
    phone: raw.PHONE || "",
    location: raw.LOCATION || "",
    linkedin: raw.LINKEDIN || "",
    github: raw["GITHUB/PORTFOLIO"] || "",
    summary: Array.isArray(raw["PROFESSIONAL SUMMARY"]) ? raw["PROFESSIONAL SUMMARY"].join(" ").trim() : "",
    educationBlocks: blockify(raw.EDUCATION),
    experienceBlocks: blockify(raw["WORK EXPERIENCE"]),
    projectBlocks: blockify(raw.PROJECTS),
    skillsText: Array.isArray(raw.SKILLS) ? raw.SKILLS.join(", ").trim() : raw.SKILLS || "",
    certsText: Array.isArray(raw["CERTIFICATIONS & AWARDS"]) ? raw["CERTIFICATIONS & AWARDS"].join("\n").trim() : "",
    languagesText: Array.isArray(raw.LANGUAGES) ? raw.LANGUAGES.join(", ").trim() : "",
  };
}

function categorizeSkills(skillsText = "", jobDesc = "") {
  const items = dedupe(splitItems(skillsText).concat(extractKeywords(jobDesc, 6)))
    .map((item) => item.replace(/\.$/, ""))
    .filter(Boolean);

  const categories = {
    Languages: [],
    Web: [],
    "ML/AI": [],
    Mobile: [],
    Cloud: [],
    Databases: [],
    Tools: [],
  };

  items.forEach((item) => {
    const lower = item.toLowerCase();
    if (/(javascript|typescript|python|java|c\+\+|c#|go|ruby|php|swift|kotlin|rust|scala|sql)/.test(lower)) categories.Languages.push(item);
    else if (/(react|angular|vue|svelte|solid|next\.?js|remix|astro|node|express|flask|django|fastapi|nest|laravel|spring|api|rest|graphql)/.test(lower)) categories.Web.push(item);
    else if (/(pytorch|tensorflow|keras|scikit-learn|jax|mxnet|fastai|huggingface|transformers|opencv|nltk|spacy|pandas|numpy|langchain|llama|ollama|gemini|openai|ai|ml)/.test(lower)) categories["ML/AI"].push(item);
    else if (/(flutter|react native|ionic|xamarin|android|ios|swiftui|kotlin multiplatform)/.test(lower)) categories.Mobile.push(item);
    else if (/(aws|azure|gcp|docker|kubernetes|terraform|linux|cloud|jenkins|github actions|gitlab ci)/.test(lower)) categories.Cloud.push(item);
    else if (/(mysql|postgres|postgresql|mongodb|sqlite|redis|oracle|database|cassandra|dynamodb|firebase|supabase)/.test(lower)) categories.Databases.push(item);
    else categories.Tools.push(item);
  });

  return Object.fromEntries(
    Object.entries(categories).filter(([, values]) => values.length)
  );
}

function parseExperienceBlock(block = "") {
  const lines = block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const result = {
    role: "",
    company: "",
    dates: "",
    achievements: "",
  };

  lines.forEach((line) => {
    if (/^role:/i.test(line)) result.role = line.replace(/^role:/i, "").trim();
    else if (/^company:/i.test(line)) result.company = line.replace(/^company:/i, "").trim();
    else if (/^(duration|dates):/i.test(line)) result.dates = line.replace(/^(duration|dates):/i, "").trim();
    else if (/^achievements:/i.test(line)) result.achievements = line.replace(/^achievements:/i, "").trim();
  });

  if (!result.role && lines[0]) result.role = lines[0];
  if (!result.company && lines[1]) result.company = lines[1];
  if (!result.achievements) result.achievements = lines.join(" ");

  return {
    ...result,
    bullets: bulletize(result.achievements, 3),
  };
}

function parseProjectBlock(block = "") {
  const lines = block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const result = {
    name: "",
    tools: "",
    description: "",
    link: "",
  };

  lines.forEach((line) => {
    if (/^project:/i.test(line)) result.name = line.replace(/^project:/i, "").trim();
    else if (/^tools:/i.test(line)) result.tools = line.replace(/^tools:/i, "").trim();
    else if (/^description:/i.test(line)) result.description = line.replace(/^description:/i, "").trim();
    else if (/^link:/i.test(line)) result.link = line.replace(/^link:/i, "").trim();
  });

  if (!result.name && lines[0]) result.name = lines[0];
  if (!result.description) result.description = lines.slice(1).join(" ");

  return {
    ...result,
    bullets: bulletize(result.description, 2),
  };
}

function buildSummary(profile, jobDesc = "") {
  if (profile.summary) return profile.summary;

  const categories = categorizeSkills(profile.skillsText, jobDesc);
  const firstSkillGroup = Object.values(categories)[0] || [];
  const topSkills = firstSkillGroup.slice(0, 2).join(" and ");
  const targetRole = humanizeRole(jobDesc, profile.summary);

  return `${targetRole} with experience translating complex requirements into polished deliverables, strong execution across ${topSkills || "high-impact work"}, and a focus on clear, measurable outcomes.`;
}

function buildResumeSections(profile, jobDesc, template) {
  const theme = getTemplateTheme(template);
  const targetRole = humanizeRole(jobDesc, profile.summary);
  const categories = categorizeSkills(profile.skillsText, jobDesc);
  const education = profile.educationBlocks.length ? profile.educationBlocks : [];
  const experience = profile.experienceBlocks.map(parseExperienceBlock);
  const projects = profile.projectBlocks.map(parseProjectBlock);
  const certs = splitItems(profile.certsText);
  const languages = splitItems(profile.languagesText);
  const summary = buildSummary(profile, jobDesc);
  const keywords = extractKeywords(jobDesc, 6);
  const contactLine = [profile.email, profile.phone, profile.location, profile.linkedin, profile.github]
    .filter(Boolean)
    .map(escapeHtml)
    .join(" | ");

  const wrapperStyle = `
    font-family:${theme.font};
    color:${theme.text};
    background:${theme.surface};
    min-height:297mm;
    box-sizing:border-box;
    padding:15mm;
    position:relative;
    overflow:hidden;
    ${theme.dark ? "box-shadow: inset 0 0 0 1px rgba(251,191,36,0.15);" : "box-shadow: inset 0 0 0 1px rgba(15,23,42,0.04);"}
  `;

  const sectionTitle = (title) => `
    <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:6mm 0 3mm;color:${theme.accent};border-bottom:1px solid ${theme.divider};padding-bottom:2mm;font-weight:900;">
      ${escapeHtml(title)}
    </h2>`;

  const sections = [];

  sections.push(`
    <div style="${wrapperStyle}">
      <div style="position:absolute;top:0;left:0;right:0;height:5mm;background:linear-gradient(90deg,${theme.accent},${theme.accentSoft},transparent);"></div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:12mm;align-items:start;padding-bottom:8mm;border-bottom:1.5px solid ${theme.divider};break-inside:avoid;">
        <div>
          <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:${theme.accent};margin-bottom:3mm;">Professional Resume</div>
          <h1 style="margin:0;font-size:30px;line-height:1.02;color:${theme.dark ? "#f8fafc" : "#101827"};font-weight:900;letter-spacing:0;">${escapeHtml(profile.name)}</h1>
          <div style="margin-top:2mm;font-size:12px;font-weight:800;color:${theme.accent};">${escapeHtml(targetRole)}</div>
        </div>
        <div style="min-width:44mm;text-align:right;font-size:10.3px;line-height:1.55;color:${theme.dark ? "#cbd5e1" : "#475569"};">
          ${contactLine || "Add your email, phone, portfolio, and location details."}
        </div>
      </div>
  `);

  sections.push(`
      ${sectionTitle("Professional Summary")}
      <p style="margin:0;font-size:11.5px;line-height:1.62;color:${theme.dark ? "#e2e8f0" : "#273244"};">${escapeHtml(summary)}</p>
  `);

  if (education.length) {
    sections.push(`
      ${sectionTitle("Education")}
      <div style="display:grid;gap:2.8mm;">
        ${education
          .map(
            (block) => `
              <div style="font-size:10.8px;line-height:1.55;color:${theme.dark ? "#e2e8f0" : "#273244"};break-inside:avoid;">${escapeHtml(block)}</div>
            `
          )
          .join("")}
      </div>
    `);
  }

  if (Object.keys(categories).length) {
    sections.push(`
      ${sectionTitle("Skills")}
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.4mm 5mm;">
        ${Object.entries(categories)
          .map(
            ([group, items]) => `
              <div style="font-size:10.5px;line-height:1.55;color:${theme.dark ? "#e2e8f0" : "#273244"};break-inside:avoid;">
                <strong style="color:${theme.accent};">${escapeHtml(group)}:</strong> ${escapeHtml(items.join(", "))}
              </div>
            `
          )
          .join("")}
      </div>
    `);
  }

  if (projects.length) {
    sections.push(`
      ${sectionTitle("Projects")}
      <div style="display:grid;gap:4mm;">
        ${projects
          .map(
            (project) => `
              <div style="break-inside:avoid;">
                <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
                  <div style="font-size:11.6px;font-weight:900;color:${theme.dark ? "#f8fafc" : "#101827"};">${escapeHtml(project.name || "Project")}</div>
                  ${project.tools ? `<div style="font-size:10px;color:${theme.accent};text-align:right;">${escapeHtml(project.tools)}</div>` : ""}
                </div>
                ${project.link ? `<div style="font-size:10px;color:${theme.accent};margin-top:2px;">${escapeHtml(project.link)}</div>` : ""}
                <ul style="margin:2mm 0 0 5mm;padding:0;font-size:10.6px;line-height:1.55;color:${theme.dark ? "#e2e8f0" : "#273244"};">
                  ${project.bullets.map((bullet) => `<li style="margin-bottom:4px;">${escapeHtml(bullet)}</li>`).join("")}
                </ul>
              </div>
            `
          )
          .join("")}
      </div>
    `);
  }

  if (certs.length) {
    sections.push(`
      ${sectionTitle("Certifications")}
      <ul style="margin:0 0 0 5mm;padding:0;font-size:10.6px;line-height:1.55;color:${theme.dark ? "#e2e8f0" : "#273244"};">
        ${certs.map((item) => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`).join("")}
      </ul>
    `);
  }

  if (experience.length) {
    sections.push(`
      ${sectionTitle("Experience")}
      <div style="display:grid;gap:4mm;">
        ${experience
          .map(
            (item) => `
              <div style="break-inside:avoid;">
                <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
                  <div>
                    <div style="font-size:11.6px;font-weight:900;color:${theme.dark ? "#f8fafc" : "#101827"};">${escapeHtml(item.role || "Experience")}</div>
                    <div style="font-size:10.5px;color:${theme.dark ? "#cbd5e1" : "#475569"};">${escapeHtml(item.company || "")}</div>
                  </div>
                  <div style="font-size:10px;color:${theme.accent};text-align:right;">${escapeHtml(item.dates || "")}</div>
                </div>
                <ul style="margin:2mm 0 0 5mm;padding:0;font-size:10.6px;line-height:1.55;color:${theme.dark ? "#e2e8f0" : "#273244"};">
                  ${item.bullets.map((bullet) => `<li style="margin-bottom:4px;">${escapeHtml(bullet)}</li>`).join("")}
                </ul>
              </div>
            `
          )
          .join("")}
      </div>
    `);
  }

  if (languages.length) {
    sections.push(`
      ${sectionTitle("Languages")}
      <div style="font-size:10.8px;line-height:1.55;color:${theme.dark ? "#e2e8f0" : "#273244"};">${escapeHtml(languages.join(", "))}</div>
    `);
  }

  if (keywords.length) {
    sections.push(`
      ${sectionTitle("Targeting Signals")}
      <div style="display:flex;flex-wrap:wrap;gap:2mm;">
        ${keywords.map((keyword) => `<span style="font-size:9.4px;font-weight:800;padding:1.5mm 2.5mm;border-radius:4px;background:${theme.accentSoft};color:${theme.accent};border:1px solid ${theme.divider};">${escapeHtml(keyword)}</span>`).join("")}
      </div>
    `);
  }

  sections.push(`</div>`);
  return sections;
}

async function streamSections(outputEl, sections, delay = 140) {
  if (!outputEl) return sections.join("");
  let html = "";
  outputEl.classList.add("typing-cursor");
  for (const section of sections) {
    html += section;
    outputEl.innerHTML = html;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  outputEl.classList.remove("typing-cursor");
  return html;
}

async function tryRemoteChat(prompt, options = {}) {
  if (!window.puter || !window.puter.ai || typeof window.puter.ai.chat !== "function") {
    throw new Error("AI service unavailable");
  }
  return window.puter.ai.chat(prompt, options);
}

function buildLocalATSAnalysis(resumeText, jobDesc) {
  const resumePlain = plainText(resumeText);
  const resumeLower = resumePlain.toLowerCase();
  const keywords = extractKeywords(jobDesc, 14);
  const matched = keywords.filter((keyword) => resumeLower.includes(keyword));
  const missing = keywords.filter((keyword) => !resumeLower.includes(keyword));

  const sectionHits = [
    /summary|profile/i.test(resumePlain),
    /experience|employment|work/i.test(resumePlain),
    /skills/i.test(resumePlain),
    /education/i.test(resumePlain),
    /project/i.test(resumePlain),
  ].filter(Boolean).length;

  const hasMetrics = /\b\d+(\.\d+)?%|\b\d+\+|\b\d+x|\b\d{4}\b/.test(resumePlain);
  const keywordScore = keywords.length ? Math.round((matched.length / keywords.length) * 45) : 20;
  const sectionScore = sectionHits * 6;
  const metricScore = hasMetrics ? 10 : 3;
  const score = Math.max(42, Math.min(96, 20 + keywordScore + sectionScore + metricScore));

  const suggestions = [];
  if (missing.length) suggestions.push(`Add stronger language around ${missing.slice(0, 5).join(", ")} to mirror the job description.`);
  if (!hasMetrics) suggestions.push("Quantify outcomes with percentages, counts, or delivery impact where possible.");
  if (sectionHits < 4) suggestions.push("Make section headings explicit so ATS systems can parse the document more reliably.");
  if (!suggestions.length) suggestions.push("Tighten the summary and top bullets so the strongest role-relevant evidence appears earlier.");

  return `
    <div style="display:grid;gap:18px;">
      <div style="padding:18px;border-radius:18px;background:linear-gradient(135deg, rgba(13,148,136,0.12), rgba(45,212,191,0.06));border:1px solid rgba(13,148,136,0.18);">
        <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#0d9488;font-weight:800;">ATS Score</div>
        <div style="font-size:48px;font-weight:900;color:#f8fafc;margin-top:8px;">${score}<span style="font-size:20px;color:#94a3b8;">/100</span></div>
        <div style="font-size:13px;line-height:1.6;color:#cbd5e1;margin-top:8px;">
          ${matched.length} matched keywords, ${missing.length} missing keywords, and ${sectionHits}/5 core resume sections detected.
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);">
          <h3 style="margin:0 0 10px;font-size:14px;color:#f8fafc;">Matched Keywords</h3>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${matched.length ? matched.map((item) => `<span style="font-size:11px;padding:5px 10px;border-radius:999px;background:rgba(13,148,136,0.16);color:#5eead4;font-weight:700;">${escapeHtml(item)}</span>`).join("") : `<span style="color:#94a3b8;font-size:12px;">No strong matches detected yet.</span>`}
          </div>
        </div>
        <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);">
          <h3 style="margin:0 0 10px;font-size:14px;color:#f8fafc;">Missing Keywords</h3>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${missing.length ? missing.map((item) => `<span style="font-size:11px;padding:5px 10px;border-radius:999px;background:rgba(244,63,94,0.14);color:#fda4af;font-weight:700;">${escapeHtml(item)}</span>`).join("") : `<span style="color:#94a3b8;font-size:12px;">Coverage looks strong against this description.</span>`}
          </div>
        </div>
      </div>
      <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);">
        <h3 style="margin:0 0 10px;font-size:14px;color:#f8fafc;">Recommended Improvements</h3>
        <ul style="margin:0 0 0 18px;padding:0;color:#cbd5e1;font-size:13px;line-height:1.7;">
          ${suggestions.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </div>
    </div>
  `;
}

function buildImprovedResumeHTML(resumeText, instructions = "") {
  const plain = plainText(resumeText);
  const lines = plain.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const name = lines[0] || "Optimized Resume";
  const summary = lines.slice(1, 4).join(" ");
  const bullets = bulletize(lines.slice(4).join(" "), 6);
  const instructionKeywords = extractKeywords(instructions, 6);

  return `
    <div style="font-family:Inter,Arial,sans-serif;background:#fff;color:#0f172a;padding:15mm;min-height:297mm;box-sizing:border-box;position:relative;overflow:hidden;">
      <div style="position:absolute;top:0;left:0;right:0;height:5mm;background:linear-gradient(90deg,#0d9488,rgba(13,148,136,0.12),transparent);"></div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:12mm;align-items:start;border-bottom:1.5px solid rgba(13,148,136,0.24);padding-bottom:8mm;break-inside:avoid;">
        <div>
          <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:#0d9488;margin-bottom:3mm;">Optimized Resume</div>
          <h1 style="margin:0;font-size:30px;line-height:1.02;color:#101827;font-weight:900;">${escapeHtml(name)}</h1>
          <div style="margin-top:2mm;font-size:11px;color:#475569;font-weight:700;">Structured for stronger clarity, impact, and recruiter readability.</div>
        </div>
        <div style="padding:3mm 4mm;border:1px solid rgba(13,148,136,0.24);background:rgba(13,148,136,0.08);color:#0d9488;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;border-radius:4px;">ATS Ready</div>
      </div>
      <section style="margin-top:7mm;padding:5mm 6mm;border:1px solid rgba(13,148,136,0.22);background:rgba(13,148,136,0.07);break-inside:avoid;">
        <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:0 0 3mm;color:#0d9488;font-weight:900;">Professional Profile</h2>
        <p style="margin:0;font-size:11.5px;line-height:1.62;color:#273244;">${escapeHtml(summary || "Experienced professional with a stronger focus on ownership, measurable outcomes, and communication of impact.")}</p>
      </section>
      <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:7mm 0 3mm;color:#0d9488;border-bottom:1px solid rgba(13,148,136,0.22);padding-bottom:2mm;font-weight:900;">Impact Highlights</h2>
      <ul style="margin:0 0 0 5mm;padding:0;font-size:10.8px;line-height:1.65;color:#273244;">
        ${bullets.map((item) => `<li style="margin-bottom:5px;">${escapeHtml(item)}</li>`).join("")}
      </ul>
      ${instructionKeywords.length ? `
        <h2 style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;margin:7mm 0 3mm;color:#0d9488;border-bottom:1px solid rgba(13,148,136,0.22);padding-bottom:2mm;font-weight:900;">Targeting Notes</h2>
        <div style="display:flex;flex-wrap:wrap;gap:2mm;">
          ${instructionKeywords.map((item) => `<span style="font-size:9.5px;padding:1.5mm 2.6mm;border-radius:4px;background:rgba(13,148,136,0.10);border:1px solid rgba(13,148,136,0.20);color:#0d9488;font-weight:800;">${escapeHtml(item)}</span>`).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function buildCoverLetterHTML(resume, jobDesc) {
  const keywords = extractKeywords(jobDesc, 6);
  const role = humanizeRole(jobDesc, "");
  const companyMatch = jobDesc.match(/\b(?:at|with|for)\s+([A-Z][A-Za-z0-9& ]{2,40})/);
  const company = companyMatch ? companyMatch[1].trim() : "your team";
  const resumeBullets = bulletize(plainText(resume), 3);

  return `
    <div style="font-family:Inter,Arial,sans-serif;line-height:1.75;color:#1f2937;">
      <p>Dear Hiring Team,</p>
      <p>I am excited to apply for the ${escapeHtml(role)} opportunity at ${escapeHtml(company)}. My background combines practical execution, clear communication, and consistent follow-through in environments that value ownership and results.</p>
      <p>${escapeHtml(resumeBullets[0] || "I have delivered work that balances technical depth with strong collaboration.")} ${escapeHtml(resumeBullets[1] || "That experience has strengthened my ability to prioritize, adapt quickly, and keep delivery aligned with business goals.")}</p>
      <p>I am especially drawn to this role because of its focus on ${escapeHtml(keywords.slice(0, 3).join(", ") || "impactful problem solving")}. I would welcome the opportunity to bring that same level of execution and professionalism to ${escapeHtml(company)}.</p>
      <p>Thank you for your time and consideration. I would be glad to discuss how my experience can support your team’s goals.</p>
      <p>Sincerely,<br>Your Name</p>
    </div>
  `;
}

function buildInterviewPrepHTML(resume, jobDesc) {
  const role = humanizeRole(jobDesc, "");
  const keywords = extractKeywords(jobDesc, 8);
  const highlights = bulletize(plainText(resume), 4);

  const questions = [
    {
      q: `How does your background prepare you for this ${role} role?`,
      a: `Connect your recent work to ${keywords.slice(0, 3).join(", ") || "the key priorities in the role"}, and anchor your answer in one concrete project or achievement.`,
    },
    {
      q: "Tell me about a project where you had to make tradeoffs under pressure.",
      a: highlights[0] || "Use a recent delivery example, explain the tradeoff, the decision made, and the result.",
    },
    {
      q: "How do you collaborate with cross-functional stakeholders?",
      a: highlights[1] || "Talk through how you align expectations, communicate progress, and resolve ambiguity with product, design, or business partners.",
    },
    {
      q: `Which skills from the job description are strongest in your experience?`,
      a: `Prioritize ${keywords.slice(0, 4).join(", ") || "your strongest technical and communication skills"} and back each one with evidence.`,
    },
    {
      q: "What would your first 30 days in this role look like?",
      a: "Frame your answer around learning the context, understanding goals, building trust, and shipping one meaningful improvement early.",
    },
  ];

  return `
    <div style="display:grid;gap:18px;">
      <div style="padding:16px;border-radius:16px;background:rgba(13,148,136,0.08);border:1px solid rgba(13,148,136,0.14);">
        <h3 style="margin:0 0 8px;color:#0d9488;">Interview Focus Areas</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${keywords.map((item) => `<span style="font-size:11px;padding:5px 9px;border-radius:999px;background:#ffffff;color:#0d9488;font-weight:700;">${escapeHtml(item)}</span>`).join("")}
        </div>
      </div>
      ${questions
        .map(
          (item) => `
            <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);">
              <h3 style="margin:0 0 8px;color:#f8fafc;font-size:14px;">${escapeHtml(item.q)}</h3>
              <p style="margin:0;color:#cbd5e1;font-size:13px;line-height:1.7;">${escapeHtml(item.a)}</p>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

async function generateResume(userInfo, jobDesc = "", outputEl = null, template = "Modern Minimalist") {
  const catalog = window.NahsanTemplates;
  const templateLabel = catalog ? catalog.getTemplate(template).name : template;
  const userPrompt = `
Transform the following structured user data into a high-end, professional resume using the "${templateLabel}" style.

--- USER DATA ---
${userInfo}

${jobDesc ? `\n--- TARGET JOB DESCRIPTION (Tailor and optimize for this role) ---\n${jobDesc}\n` : ""}

STRICT FORMATTING INSTRUCTIONS:
1. SECTION SEQUENCE: 1. Header, 2. Summary, 3. Education, 4. Skills, 5. Projects, 6. Certifications, 7. Work Experience (REMOVE if empty), 8. Languages.
2. SUMMARY: Exactly 2-3 lines. Include target role and top skills.
3. SKILLS: Categorize into (Languages, Web, Tools, Databases).
4. Apply the "${templateLabel}" visual style using inline CSS.
5. Use a print-safe A4 wrapper: min-height:297mm; box-sizing:border-box; padding:14mm 15mm; background:#fff; no shadows, transforms, or fixed positioning.
6. Use elegant but ATS-safe styling: subtle accent line, compact section spacing, readable 10-12px body type, and break-inside:avoid on major sections.
7. Return ONLY the HTML body content.`;

  try {
    const response = await tryRemoteChat(userPrompt, {
      model: "claude-3-5-sonnet",
      system: ENGINE_SYSTEM_PROMPT,
      stream: false,
    });

    let text = response?.message?.content || response.toString();
    text = text.replace(/^```html?\s*/i, "").replace(/```\s*$/, "");
    if (outputEl) {
      outputEl.innerHTML = text;
      outputEl.classList.remove("typing-cursor");
    }
    return text;
  } catch (error) {
    const profile = parseStructuredUserInfo(userInfo);
    const sections = buildResumeSections(profile, jobDesc, template);
    return streamSections(outputEl, sections);
  }
}

async function analyzeATSScore(resumeText, jobDesc, outputEl = null) {
  const prompt = `Analyze this resume against the job description:
--- RESUME ---
${resumeText}
--- JOB DESCRIPTION ---
${jobDesc}
Provide a detailed ATS analysis with score, missing keywords, and improvement suggestions in clean HTML format.`;

  try {
    if (outputEl) {
      outputEl.innerHTML = '<div class="loader-center"><div class="loader loader-lg"></div><p>Calculating score...</p></div>';
    }

    const response = await tryRemoteChat(prompt, {
      model: "claude-3-5-sonnet",
      system: ATS_SYSTEM_PROMPT,
    });

    let text = response?.message?.content || response.toString();
    text = text.replace(/^```html?\s*/i, "").replace(/```\s*$/, "");
    if (outputEl) outputEl.innerHTML = text;
    return text;
  } catch (_) {
    const localHtml = buildLocalATSAnalysis(resumeText, jobDesc);
    if (outputEl) outputEl.innerHTML = localHtml;
    return localHtml;
  }
}

async function improveResume(resumeText, instructions = "", outputEl = null) {
  const prompt = `Improve and optimize this resume. Make it more professional, ATS-friendly, and impactful.
${instructions ? `Specific instructions: ${instructions}` : ""}
--- CURRENT RESUME ---
${resumeText}
Output the improved resume in clean HTML format.`;

  try {
    const response = await tryRemoteChat(prompt, {
      model: "claude-3-5-sonnet",
      system: ENGINE_SYSTEM_PROMPT,
    });

    let text = response?.message?.content || response.toString();
    text = text.replace(/^```html?\s*/i, "").replace(/```\s*$/, "");
    if (outputEl) outputEl.innerHTML = text;
    return text;
  } catch (_) {
    const localHtml = buildImprovedResumeHTML(resumeText, instructions);
    if (outputEl) outputEl.innerHTML = localHtml;
    return localHtml;
  }
}

async function generateProfessionalSummary(fullName, skills, jobDesc = "") {
  const prompt = `Write a concise, professional 2-3 sentence resume summary for ${fullName || "a candidate"} with skills in ${skills || "their field"}. ${jobDesc ? `Target role details: ${jobDesc}` : ""} Return only the summary text.`;

  try {
    const response = await tryRemoteChat(prompt, {
      model: "gpt-4o-mini",
      stream: false,
    });
    return (response?.message?.content || response.toString()).trim();
  } catch (_) {
    const topSkills = splitItems(skills).slice(0, 3).join(", ");
    const role = humanizeRole(jobDesc, "");
    return `${role} with experience turning complex requirements into polished outcomes, strong execution across ${topSkills || "cross-functional work"}, and a focus on measurable impact and clear collaboration.`;
  }
}

async function rewriteExperienceText(text) {
  const prompt = `Rewrite the following work experience into 3 concise, action-oriented resume bullets. Return plain text only.\n\n${text}`;

  try {
    const response = await tryRemoteChat(prompt, {
      model: "gpt-4o-mini",
      stream: false,
    });
    return (response?.message?.content || response.toString()).trim();
  } catch (_) {
    return bulletize(text, 3).map((item) => `• ${item}`).join("\n");
  }
}

async function generateCoverLetter(resume, jobDesc, outputEl = null) {
  const prompt = `--- RESUME ---\n${resume}\n\n--- JOB DESCRIPTION ---\n${jobDesc}\n\nWrite a compelling cover letter in clean HTML.`;

  try {
    const response = await tryRemoteChat(prompt, {
      model: "claude-3-5-sonnet",
      system: `You are an expert career consultant and professional writer. Output only clean HTML using <p>, <strong>, and <br>.`,
      stream: false,
    });
    const html = (response?.message?.content || response.toString()).replace(/^```html?\s*/i, "").replace(/```\s*$/, "");
    if (outputEl) outputEl.innerHTML = html;
    return html;
  } catch (_) {
    const html = buildCoverLetterHTML(resume, jobDesc);
    if (outputEl) outputEl.innerHTML = html;
    return html;
  }
}

async function generateInterviewPrep(resume, jobDesc, outputEl = null) {
  const prompt = `--- RESUME ---\n${resume}\n\n--- JOB DESCRIPTION ---\n${jobDesc}\n\nGenerate a role-specific interview preparation guide in clean HTML.`;

  try {
    const response = await tryRemoteChat(prompt, {
      model: "claude-3-5-sonnet",
      system: `You are an expert technical interviewer and career coach. Output only clean HTML using headings, lists, and paragraphs.`,
      stream: false,
    });
    const html = (response?.message?.content || response.toString()).replace(/^```html?\s*/i, "").replace(/```\s*$/, "");
    if (outputEl) outputEl.innerHTML = html;
    return html;
  } catch (_) {
    const html = buildInterviewPrepHTML(resume, jobDesc);
    if (outputEl) outputEl.innerHTML = html;
    return html;
  }
}

window.generateResume = generateResume;
window.analyzeATSScore = analyzeATSScore;
window.improveResume = improveResume;
window.generateProfessionalSummary = generateProfessionalSummary;
window.rewriteExperienceText = rewriteExperienceText;
window.generateCoverLetter = generateCoverLetter;
window.generateInterviewPrep = generateInterviewPrep;

})();
