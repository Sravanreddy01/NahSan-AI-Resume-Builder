// ============================================================
// Nahsan — Runtime + Supabase Bridge
// Provides remote-first behavior with a local demo fallback.
// ============================================================

const SUPABASE_URL = "https://krgmdiuirnyqdkhjkoao.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4kESBjjnPbpVjX0SFKfsvw_xnCI3BZg";

const STORAGE_KEYS = {
  demoUsers: "nahsan_demo_users",
  session: "nahsan_demo_session",
  guest: "nahsan_guest_profile",
  resumes: "nahsan_local_resumes",
  drafts: "nahsan_local_drafts",
  notices: "nahsan_runtime_notices",
};

function safeReadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function safeWriteJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeEmail(email = "") {
  return email.trim().toLowerCase();
}

function nowIso() {
  return new Date().toISOString();
}

function getGuestProfile() {
  const stored = safeReadJSON(STORAGE_KEYS.guest, null);
  if (stored && stored.id) {
    return {
      id: stored.id,
      email: stored.email || "",
      role: stored.role || "guest",
      is_guest: true,
      created_at: stored.created_at || nowIso(),
    };
  }

  const created = {
    id: uid("guest"),
    email: "",
    role: "guest",
    is_guest: true,
    created_at: nowIso(),
  };
  safeWriteJSON(STORAGE_KEYS.guest, created);
  return created;
}

function isGuestId(userId = "") {
  return String(userId).startsWith("guest_");
}

function getDisplayName(user = null) {
  const metadata = user?.user_metadata || {};
  const name =
    user?.full_name ||
    user?.name ||
    metadata.full_name ||
    metadata.name ||
    metadata.user_name ||
    "";

  if (name) return name;
  if (user?.email) {
    return user.email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }
  return "Nahsan User";
}

function stripHtml(html = "") {
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.textContent || div.innerText || "").trim();
}

function getDemoUsers() {
  const users = safeReadJSON(STORAGE_KEYS.demoUsers, null);
  if (users && users.length) return users;

  const seeded = [
    {
      id: "demo_user_default",
      email: "demo@nahsan.ai",
      password: "password123",
      full_name: "Demo User",
      role: "user",
      created_at: nowIso(),
    },
  ];
  safeWriteJSON(STORAGE_KEYS.demoUsers, seeded);
  return seeded;
}

function saveDemoUsers(users) {
  safeWriteJSON(STORAGE_KEYS.demoUsers, users);
}

function getDemoSession() {
  return safeReadJSON(STORAGE_KEYS.session, null);
}

function setDemoSession(user) {
  const sessionUser = {
    id: user.id,
    email: user.email,
    full_name: user.full_name || user.name || "",
    name: user.name || user.full_name || "",
    role: user.role || "user",
    created_at: user.created_at || nowIso(),
  };
  safeWriteJSON(STORAGE_KEYS.session, sessionUser);
  return sessionUser;
}

function clearDemoSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

function getLocalResumes() {
  return safeReadJSON(STORAGE_KEYS.resumes, []);
}

function saveLocalResumes(records) {
  safeWriteJSON(STORAGE_KEYS.resumes, records);
}

function getDraftStore() {
  return safeReadJSON(STORAGE_KEYS.drafts, {});
}

function isAuthPage() {
  return window.location.pathname.endsWith("auth.html");
}

function isRemoteClientAvailable() {
  return Boolean(window.supabase && typeof window.supabase.createClient === "function");
}

let supabaseClient = null;
let runtimeMode = "demo";

if (isRemoteClientAvailable()) {
  try {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    runtimeMode = "hybrid";
  } catch (error) {
    console.warn("Supabase client creation failed. Falling back to local runtime.", error);
  }
}

window.supabase = supabaseClient;

async function getRemoteUserSafe() {
  if (!supabaseClient) return null;
  try {
    const {
      data: { user },
      error,
    } = await supabaseClient.auth.getUser();
    if (error) throw error;
    return user || null;
  } catch (error) {
    return null;
  }
}

async function getCurrentUser() {
  const remoteUser = await getRemoteUserSafe();
  if (remoteUser) {
    runtimeMode = "hybrid";
    return remoteUser;
  }

  const demoUser = getDemoSession();
  if (demoUser) {
    runtimeMode = "demo";
    return demoUser;
  }

  runtimeMode = supabaseClient ? "hybrid" : "guest";
  return getGuestProfile();
}

async function authSignIn(email, password) {
  const cleanEmail = normalizeEmail(email);
  let remoteError = null;

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
      runtimeMode = "hybrid";
      return {
        user: data.user,
        mode: "remote",
      };
    } catch (error) {
      remoteError = error;
    }
  }

  const localUser = getDemoUsers().find(
    (user) => normalizeEmail(user.email) === cleanEmail && user.password === password
  );

  if (!localUser) {
    if (remoteError) {
      throw new Error("Online sign in is unavailable and no matching local account was found.");
    }
    throw new Error("Invalid email or password.");
  }

  runtimeMode = "demo";
  return {
    user: setDemoSession(localUser),
    mode: "demo",
    notice: remoteError ? "Signed in using local demo mode." : "",
  };
}

async function authSignInWithGoogle() {
  if (!supabaseClient || !supabaseClient.auth || typeof supabaseClient.auth.signInWithOAuth !== "function") {
    throw new Error("Google sign-in needs Supabase OAuth to be available. Check the Supabase Google provider and redirect URL settings.");
  }

  const redirectTo = `${window.location.origin}/index.html`;
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
    },
  });

  if (error) throw error;
  return { mode: "remote", provider: "google" };
}

async function authSignUp(email, password, fullName = "") {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(fullName || "").trim();
  let remoteError = null;

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/index.html`,
          data: {
            full_name: cleanName,
            name: cleanName,
          },
        },
      });
      if (error) throw error;

      if (data.user) {
        try {
          await supabaseClient.from("users").insert([
            {
              id: data.user.id,
              email: data.user.email,
              role: "user",
            },
          ]);
        } catch (_) {
          // Ignore profile creation issues; auth still succeeded.
        }
      }

      runtimeMode = "hybrid";
      return {
        user: data.user,
        mode: "remote",
        session: data.session || null,
      };
    } catch (error) {
      remoteError = error;
    }
  }

  const users = getDemoUsers();
  if (users.some((user) => normalizeEmail(user.email) === cleanEmail)) {
    throw new Error("An account with this email already exists.");
  }

  const newUser = {
    id: uid("user"),
    email: cleanEmail,
    password,
    full_name: cleanName,
    name: cleanName,
    role: "user",
    created_at: nowIso(),
  };
  users.push(newUser);
  saveDemoUsers(users);
  runtimeMode = "demo";

  return {
    user: setDemoSession(newUser),
    mode: "demo",
    notice: remoteError ? "Online sign up is unavailable, so a local workspace account was created." : "",
  };
}

async function authSignOut() {
  if (supabaseClient) {
    try {
      await supabaseClient.auth.signOut();
    } catch (_) {
      // Ignore remote sign-out problems; local cleanup still matters.
    }
  }
  clearDemoSession();
  runtimeMode = supabaseClient ? "hybrid" : "guest";
}

async function checkAuth() {
  const user = await getCurrentUser();
  const isGuest = Boolean(user && user.is_guest);
  const page = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();

  if (isGuest) {
    window.location.href = "auth.html";
    return null;
  }

  if (page === "admin.html") {
    return user;
  }

  return user;
}

async function getProfile(userId) {
  if (supabaseClient && !isGuestId(userId)) {
    try {
      const { data, error } = await supabaseClient
        .from("users")
        .select("id, email, role, created_at")
        .eq("id", userId)
        .single();
      if (!error && data) return data;
    } catch (_) {
      // Fall back to local profile below.
    }
  }

  const localUser = getDemoUsers().find((user) => user.id === userId) || getDemoSession();
  if (!localUser) return null;

  return {
    id: localUser.id,
    email: localUser.email,
    full_name: localUser.full_name || localUser.name || "",
    name: localUser.name || localUser.full_name || "",
    role: localUser.role || "user",
    created_at: localUser.created_at || nowIso(),
  };
}

async function listResumeRecords(userId) {
  if (supabaseClient && !isGuestId(userId)) {
    try {
      const { data, error } = await supabaseClient
        .from("resumes")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) return data;
    } catch (_) {
      // Use local fallback below.
    }
  }

  return getLocalResumes()
    .filter((record) => record.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function getResumeRecord(id) {
  if (supabaseClient && !String(id).startsWith("resume_")) {
    try {
      const { data, error } = await supabaseClient
        .from("resumes")
        .select("*")
        .eq("id", id)
        .single();
      if (!error && data) return data;
    } catch (_) {
      // Fall through to local.
    }
  }

  return getLocalResumes().find((record) => record.id === id) || null;
}

async function saveResumeRecord(record) {
  const enriched = {
    id: record.id || uid("resume"),
    created_at: record.created_at || nowIso(),
    updated_at: nowIso(),
    ...record,
  };

  if (supabaseClient && !isGuestId(enriched.user_id)) {
    try {
      const { data, error } = await supabaseClient
        .from("resumes")
        .insert([enriched])
        .select()
        .single();
      if (!error && data) return data;
    } catch (_) {
      // Continue into local fallback.
    }
  }

  const records = getLocalResumes();
  records.unshift(enriched);
  saveLocalResumes(records);
  return enriched;
}

async function deleteResumeRecord(id) {
  const localMatch = getLocalResumes().find((record) => record.id === id);

  if (supabaseClient && !(localMatch && isGuestId(localMatch.user_id)) && !String(id).startsWith("resume_")) {
    try {
      const { error } = await supabaseClient.from("resumes").delete().eq("id", id);
      if (!error) return { error: null };
    } catch (_) {
      // Fall through to local delete.
    }
  }

  const nextRecords = getLocalResumes().filter((record) => record.id !== id);
  saveLocalResumes(nextRecords);
  return { error: null };
}

function saveDraft(key, value) {
  const drafts = getDraftStore();
  drafts[key] = {
    ...value,
    updated_at: nowIso(),
  };
  safeWriteJSON(STORAGE_KEYS.drafts, drafts);
}

function getDraft(key) {
  return getDraftStore()[key] || null;
}

function clearDraft(key) {
  const drafts = getDraftStore();
  delete drafts[key];
  safeWriteJSON(STORAGE_KEYS.drafts, drafts);
}

async function getLatestResumeText() {
  const currentUser = await getCurrentUser();
  if (!currentUser) return "";

  const records = await listResumeRecords(currentUser.id);
  const latest = records[0];
  return latest ? stripHtml(latest.resume_text || "") : "";
}

function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  toast.innerHTML = `<span style="font-size:1.1rem">${icons[type] || "ℹ"}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all .3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function notifyRuntimeMode() {
  const pageKey = `${window.location.pathname}:runtime-notice`;
  const seen = safeReadJSON(STORAGE_KEYS.notices, {});
  if (seen[pageKey]) return;

  if (!supabaseClient) {
    showToast("Running in local workspace mode. Your drafts and resumes will still work.", "info");
    seen[pageKey] = true;
    safeWriteJSON(STORAGE_KEYS.notices, seen);
  }
}

function ensureGlassUiCss() {
  const href = "css/ui-glass.css?v=auth-gate-profile";
  if (document.querySelector(`link[rel="stylesheet"][href^="css/ui-glass.css"]`)) return;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

function getUiTheme() {
  const theme = localStorage.getItem("nahsan_ui_theme");
  return theme || "teal";
}

function setUiTheme(theme) {
  localStorage.setItem("nahsan_ui_theme", theme);
  document.documentElement.dataset.uiTheme = theme;
}

function mountUiThemeToggle() {
  return;
  if (document.getElementById("ui-theme-toggle")) return;

  const themes = ["teal", "sky", "coral", "mint"];
  const themeLabels = {
    teal: "Aqua",
    sky: "Sky",
    coral: "Coral",
    mint: "Mint",
  };
  const current = getUiTheme();
  setUiTheme(current);

  const host =
    document.querySelector(".nav-actions") ||
    document.querySelector(".nav-right") ||
    document.querySelector(".nav-inner") ||
    document.querySelector(".dash-nav") ||
    document.querySelector(".page-nav") ||
    document.querySelector(".builder-nav") ||
    null;

  const button = document.createElement("button");
  button.type = "button";
  button.id = "ui-theme-toggle";
  button.className = "ui-theme-btn";
  button.setAttribute("aria-label", "Change interface theme");
  button.title = "Change interface theme";
  button.innerHTML = `<span class="ui-theme-dot" aria-hidden="true"></span><span id="ui-theme-label">Theme</span>`;

  const label = button.querySelector("#ui-theme-label");
  const updateLabel = () => {
    const themeName = document.documentElement.dataset.uiTheme || "teal";
    label.textContent = themeLabels[themeName] || themeName.charAt(0).toUpperCase() + themeName.slice(1);
  };
  updateLabel();

  button.addEventListener("click", () => {
    const active = document.documentElement.dataset.uiTheme || "teal";
    const idx = themes.indexOf(active);
    const next = themes[(idx + 1 + themes.length) % themes.length] || "teal";
    setUiTheme(next);
    updateLabel();
  });

  if (host) {
    host.appendChild(button);
  } else {
    button.style.position = "fixed";
    button.style.right = "18px";
    button.style.bottom = "18px";
    button.style.zIndex = "9999";
    document.body.appendChild(button);
  }
}

function mountLiquidGlassEffects() {
  if (document.body.dataset.liquidGlassReady === "true") return;
  document.body.dataset.liquidGlassReady = "true";
  document.body.classList.add("liquid-ui-ready");

  if (!document.querySelector(".liquid-ambient")) {
    const ambient = document.createElement("div");
    ambient.className = "liquid-ambient";
    ambient.setAttribute("aria-hidden", "true");
    document.body.prepend(ambient);
  }
}

window.NahsanRuntime = {
  get mode() {
    return runtimeMode;
  },
  get isRemoteReady() {
    return Boolean(supabaseClient);
  },
  stripHtml,
  getDisplayName,
  getCurrentUser,
  checkAuth,
  getProfile,
  authSignIn,
  authSignUp,
  authSignInWithGoogle,
  authSignOut,
  listResumeRecords,
  getResumeRecord,
  saveResumeRecord,
  deleteResumeRecord,
  saveDraft,
  getDraft,
  clearDraft,
  getLatestResumeText,
  notifyRuntimeMode,
  getUiTheme,
  setUiTheme,
};

(async () => {
  const onAuthPage = isAuthPage();

  if (!onAuthPage) {
    await checkAuth();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        if (!onAuthPage) {
          ensureGlassUiCss();
          mountLiquidGlassEffects();
          notifyRuntimeMode();
        }
      },
      { once: true }
    );
  } else {
    if (!onAuthPage) {
      ensureGlassUiCss();
      mountLiquidGlassEffects();
      notifyRuntimeMode();
    }
  }
})();
