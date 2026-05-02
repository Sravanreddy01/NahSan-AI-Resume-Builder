// ============================================================
// Nahsan — Admin Panel Logic (admin.js)
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {
  const user = await checkAuth();
  if (!user) return;

  if (!NahsanRuntime.isRemoteReady) {
    showToast("Admin panel requires connected mode.", "error");
    setTimeout(() => (window.location.href = "dashboard.html"), 1200);
    return;
  }

  // Verify admin role
  const profile = await getProfile(user.id);
  if (!profile || profile.role !== "admin") {
    showToast("Access denied — Admins only", "error");
    setTimeout(() => (window.location.href = "index.html"), 1500);
    return;
  }

  loadAllUsers();
  loadAllResumes();
});

// ── Load All Users ──────────────────────────────────────────
async function loadAllUsers() {
  const list = document.getElementById("users-list");

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    list.innerHTML = `<p style="color:#f87171;">Error: ${error.message}</p>`;
    return;
  }

  // Update stat
  document.getElementById("admin-stat-users").textContent = data.length;

  if (!data.length) {
    list.innerHTML = `<p class="text-muted text-center" style="padding:2rem;">No users found.</p>`;
    return;
  }

  list.innerHTML = data
    .map((u) => {
      const initials = (u.email || "?")
        .split("@")[0]
        .substring(0, 2)
        .toUpperCase();
      const date = new Date(u.created_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const isAdmin = u.role === "admin";

      return `
      <div class="user-row">
        <div class="user-info">
          <div class="user-avatar">${initials}</div>
          <div>
            <div class="font-semibold text-sm">${u.email}</div>
            <div class="text-xs text-muted">Joined ${date}</div>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <span class="badge ${isAdmin ? "badge-warning" : "badge-primary"}">${u.role}</span>
          ${
            !isAdmin
              ? `<button class="btn btn-ghost btn-sm" onclick="promoteUser('${u.id}')" title="Promote to Admin">⬆</button>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");
}

// ── Load All Resumes ────────────────────────────────────────
async function loadAllResumes() {
  const list = document.getElementById("all-resumes");

  const { data, error } = await supabase
    .from("resumes")
    .select("*, users(email)")
    .order("created_at", { ascending: false });

  if (error) {
    list.innerHTML = `<p style="color:#f87171;">Error: ${error.message}</p>`;
    return;
  }

  // Update stats
  document.getElementById("admin-stat-resumes").textContent = data.length;

  const today = new Date().toDateString();
  const todayCount = data.filter(
    (r) => new Date(r.created_at).toDateString() === today
  ).length;
  document.getElementById("admin-stat-today").textContent = todayCount;

  if (!data.length) {
    list.innerHTML = `<p class="text-muted text-center" style="padding:2rem;">No resumes generated yet.</p>`;
    return;
  }

  list.innerHTML = data
    .map((r) => {
      const date = new Date(r.created_at).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      const email = r.users?.email || "Unknown";

      // Preview text
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = r.resume_text || "";
      const preview =
        tempDiv.textContent?.substring(0, 100) || "No content";

      return `
      <div style="padding: 16px 0; border-bottom: 1px solid var(--border);">
        <div class="flex items-center justify-between">
          <div>
            <span class="font-semibold text-sm">${email}</span>
            <span class="text-xs text-muted" style="margin-left: 8px;">${date}</span>
          </div>
          <div class="flex gap-1">
            <button class="btn btn-ghost btn-sm" onclick="adminViewResume('${r.id}')">View</button>
            <button class="btn btn-danger btn-sm" onclick="adminDeleteResume('${r.id}')">✕</button>
          </div>
        </div>
        <p class="text-xs text-muted mt-1" style="line-height:1.4;">${preview}…</p>
      </div>`;
    })
    .join("");
}

// ── Promote User to Admin ───────────────────────────────────
window.promoteUser = async (userId) => {
  if (!confirm("Promote this user to Admin?")) return;

  const { error } = await supabase
    .from("users")
    .update({ role: "admin" })
    .eq("id", userId);

  if (error) {
    showToast("Promotion failed: " + error.message, "error");
  } else {
    showToast("User promoted to Admin!", "success");
    loadAllUsers();
  }
};

// ── Admin View Resume ───────────────────────────────────────
window.adminViewResume = async (id) => {
  const { data, error } = await supabase
    .from("resumes")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    showToast("Could not load resume", "error");
    return;
  }

  const win = window.open("", "Resume Preview", "width=900,height=1000");
  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Resume Preview | Nahsan Admin</title>
      <style>
        body { margin: 0; background: #1a1a2e; display: flex; justify-content: center; padding: 20px; }
        #resume-output-container {
          background: #fff; width: 210mm; min-height: 297mm; padding: 20mm;
          box-shadow: 0 12px 40px rgba(0,0,0,.4);
          font-family: Georgia, 'Times New Roman', serif; font-size: 11pt;
          line-height: 1.5; color: #1a1a1a;
        }
        h1 { font-size: 22pt; color: #111; margin-bottom: 4px; }
        h2 { font-size: 14pt; color: #333; border-bottom: 2px solid #10b981; padding-bottom: 4px; margin: 18px 0 10px; text-transform: uppercase; letter-spacing: 0.05em; }
        h3 { font-size: 12pt; color: #222; margin: 10px 0 4px; }
        ul { margin: 6px 0 6px 20px; }
        li { margin: 3px 0; }
        a { color: #10b981; }
      </style>
    </head>
    <body>
      <div id="resume-output-container">${data.resume_text}</div>
    </body>
    </html>
  `);
  win.document.close();
};

// ── Admin Delete Resume ─────────────────────────────────────
window.adminDeleteResume = async (id) => {
  if (!confirm("Delete this resume permanently?")) return;

  const { error } = await supabase.from("resumes").delete().eq("id", id);

  if (error) {
    showToast("Delete failed: " + error.message, "error");
  } else {
    showToast("Resume deleted", "success");
    loadAllResumes();
  }
};
