// ============================================================
// Nahsan — Dashboard (app.js)
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {
  const user = await checkAuth();
  if (!user) return;

  const welcomeHeading = document.querySelector(".welcome h1");
  if (welcomeHeading && user.email) {
    const firstPart = user.email.split("@")[0].replace(/[._-]+/g, " ");
    const prettyName = firstPart.replace(/\b\w/g, (char) => char.toUpperCase());
    welcomeHeading.textContent = `Welcome back, ${prettyName}!`;
  }

  const templateQuickAction = Array.from(document.querySelectorAll(".action-label")).find((el) => el.textContent.includes("Templates"));
  templateQuickAction?.nextElementSibling && (templateQuickAction.nextElementSibling.textContent = "100 templates");

  // Check admin role
  const profile = await getProfile(user.id);
  if (profile && profile.role === "admin") {
    document.getElementById("admin-link").classList.remove("hidden");
  }

  loadUserResumes(user.id);
});

// ── Load User Resumes ───────────────────────────────────────
async function loadUserResumes(userId) {
  const listEl = document.getElementById("resumes-list");
  const loadingEl = document.getElementById("loading-resumes");
  const emptyEl = document.getElementById("no-resumes");

  let data = [];
  let error = null;
  try {
    data = await NahsanRuntime.listResumeRecords(userId);
  } catch (err) {
    error = err;
  }

  // Hide loader
  if (loadingEl) loadingEl.remove();

  if (error) {
    listEl.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding:3rem; color:#f87171;">
        <p>Error loading resumes: ${error.message}</p>
      </div>`;
    return;
  }

  if (!data || data.length === 0) {
    listEl.classList.add("hidden");
    emptyEl.classList.remove("hidden");
    updateStats(0, 0);
    return;
  }

  // Update stats
  const now = new Date();
  const thisMonth = data.filter((r) => {
    const d = new Date(r.created_at);
    return (
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  }).length;
  const latestText = data[0]?.resume_text || "";
  const metricMatches = (NahsanRuntime.stripHtml(latestText).match(/\b\d+%|\b\d+\+|\b\d+x/gi) || []).length;
  updateStats(data.length, thisMonth, metricMatches);

  // Render resume cards
  listEl.innerHTML = data
    .map((resume, i) => {
      const date = new Date(resume.created_at);
      const dateStr = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const timeStr = date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });

      // Extract preview text (strip HTML)
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = resume.resume_text || "";
      const previewText =
        tempDiv.textContent?.substring(0, 200) || "No preview available";

      // Extract title from first h1/h2 or use date
      const titleMatch = resume.resume_text?.match(
        /<h[12][^>]*>(.*?)<\/h[12]>/i
      );
      const title = titleMatch
        ? titleMatch[1].replace(/<[^>]*>/g, "")
        : `Resume — ${dateStr}`;

      return `
        <div class="resume-card animate-in" style="animation-delay: ${i * 0.08}s">
          <div class="resume-card-header">
            <div>
              <div class="resume-card-title">${title}</div>
              <div class="resume-card-date">${dateStr} · ${timeStr}</div>
            </div>
            <span class="badge-pdf">PDF Ready</span>
          </div>
          <div class="resume-card-preview">${previewText}…</div>
          <div class="resume-card-actions">
            <button onclick="viewResume('${resume.id}')" class="btn-sm btn-ghost-sm" style="background:var(--bg-card,rgba(255,255,255,0.04));color:var(--text-muted,#94a3b8);border:1px solid var(--border,rgba(255,255,255,0.08));flex:1">View</button>
            <button onclick="downloadResume('${resume.id}')" class="btn-sm btn-primary-sm" style="background:var(--primary,#0d9488);color:white;flex:1">Download</button>
            <button onclick="deleteResume('${resume.id}')" class="btn-sm btn-danger-sm" style="background:rgba(244,63,94,0.1);color:#f43f5e;border:1px solid rgba(244,63,94,0.2)">✕</button>
          </div>
        </div>`;
    })
    .join("");
}

// ── Stats ───────────────────────────────────────────────────
function updateStats(total, recent, impactSignals = 0) {
  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-recent").textContent = recent;
  const thirdStat = document.querySelectorAll(".stat-value")[2];
  if (thirdStat) {
    thirdStat.textContent = total ? `${Math.max(impactSignals, 1)}` : "0";
  }
  const thirdLabel = document.querySelectorAll(".stat-label")[2];
  if (thirdLabel) {
    thirdLabel.textContent = "Impact Signals";
  }
}

// ── View Resume ─────────────────────────────────────────────
window.viewResume = async (id) => {
  let data = null;
  let error = null;
  try {
    data = await NahsanRuntime.getResumeRecord(id);
  } catch (err) {
    error = err;
  }

  if (error || !data) {
    showToast("Could not load resume", "error");
    return;
  }

  const win = window.open("", "Resume Preview", "width=900,height=1000");
  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Resume Preview | Nahsan</title>
      <style>
        body { margin: 0; background: #e2e8f0; display: flex; justify-content: center; padding: 18px; }
      </style>
    </head>
    <body>
      ${data.resume_text}
    </body>
    </html>
  `);
  win.document.close();
};

// ── Download Resume as PDF ──────────────────────────────────
window.downloadResume = async (id) => {
  showToast("Preparing PDF download...", "info");
  let data = null;
  let error = null;
  try {
    data = await NahsanRuntime.getResumeRecord(id);
  } catch (err) {
    error = err;
  }

  if (error || !data) {
    showToast("Could not load resume for download", "error");
    return;
  }

  // Create a hidden container for html2pdf
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.innerHTML = `<div id="pdf-temp" style="background:#fff;">${data.resume_text}</div>`;
  document.body.appendChild(container);

  // Load html2pdf dynamically if not already loaded
  if (typeof html2pdf === "undefined") {
    const script = document.createElement("script");
    script.src =
      "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    document.head.appendChild(script);
    await new Promise((r) => (script.onload = r));
  }

  const opt = {
    margin: 0,
    filename: "Nahsan_Resume.pdf",
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
  };

  await html2pdf().set(opt).from(container.firstChild).save();
  container.remove();
  showToast("PDF downloaded!", "success");
};

// ── Delete Resume ───────────────────────────────────────────
window.deleteResume = async (id) => {
  if (!confirm("Delete this resume? This cannot be undone.")) return;

  const { error } = await NahsanRuntime.deleteResumeRecord(id);

  if (error) {
    showToast("Delete failed: " + error.message, "error");
  } else {
    showToast("Resume deleted", "success");
    // Re-render
    const user = await checkAuth();
    if (user) loadUserResumes(user.id);
  }
};

// ── Log Out ─────────────────────────────────────────────────
document.getElementById("logout-btn").addEventListener("click", async () => {
  await NahsanRuntime.authSignOut();
  window.location.href = "auth.html";
});
