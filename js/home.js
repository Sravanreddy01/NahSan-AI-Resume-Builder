// ============================================================
// Nahsan — Landing Page Dynamics
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {
  const user = await NahsanRuntime.getCurrentUser();
  const isSignedIn = Boolean(user && !user.is_guest);
  const draft = NahsanRuntime.getDraft("builder-workspace");
  const primaryCta = document.querySelector(".hero-cta .btn-primary");
  const secondaryCta = document.querySelector(".hero-cta .btn-ghost");
  const ctaBannerButton = document.querySelector(".cta-banner .btn");
  const statNumbers = document.querySelectorAll(".hero-stat-num");
  const statLabels = document.querySelectorAll(".hero-stat-label");
  const footerBottom = document.querySelector(".footer-bottom");
  const navLogin = document.getElementById("nav-login");
  const navProfile = document.getElementById("nav-profile");
  const navLogout = document.getElementById("logout-btn");

  if (footerBottom) {
    footerBottom.innerHTML = `&copy; ${new Date().getFullYear()} Nahsan. All rights reserved.`;
  }

  if (primaryCta) {
    if (isSignedIn) {
      primaryCta.textContent = draft ? "Continue My Resume" : "Open My Dashboard";
      primaryCta.href = draft ? "create.html" : "dashboard.html";
    } else {
      primaryCta.textContent = draft ? "Continue Building" : "Create My Resume";
      primaryCta.href = "create.html";
    }
  }

  if (navLogin && navProfile && navLogout) {
    navLogin.style.display = isSignedIn ? "none" : "";
    navProfile.style.display = isSignedIn ? "" : "none";
    navLogout.style.display = isSignedIn ? "" : "none";
  }

  if (secondaryCta) {
    secondaryCta.textContent = "Explore Templates";
    secondaryCta.href = "templates.html";
  }

  if (ctaBannerButton) {
    if (isSignedIn) {
      ctaBannerButton.textContent = draft ? "Continue where I left off →" : "Open my workspace →";
      ctaBannerButton.href = draft ? "create.html" : "dashboard.html";
    } else {
      ctaBannerButton.textContent = draft ? "Continue as guest →" : "Build a resume now →";
      ctaBannerButton.href = "create.html";
    }
  }

  if (statNumbers.length >= 3 && statLabels.length >= 3) {
    const records = user ? await NahsanRuntime.listResumeRecords(user.id) : [];
    statNumbers[0].textContent = records.length ? `${records.length}` : "100";
    statLabels[0].textContent = records.length ? "Resumes Saved" : "Templates Ready";

    statNumbers[1].textContent = draft?.jobDesc ? "Live" : "98%";
    statLabels[1].textContent = draft?.jobDesc ? "Targeting Draft" : "ATS Pass Rate";

    statNumbers[2].textContent = isSignedIn ? "Synced" : "Local";
    statLabels[2].textContent = isSignedIn ? "Signed-In Mode" : "Guest Mode";
  }

  if (draft && primaryCta) {
    const note = document.createElement("div");
    note.style.cssText = "margin-top:14px;font-size:0.82rem;color:var(--primary-light);font-weight:700;";
    note.textContent = `Draft restored from ${new Date(draft.updated_at).toLocaleString()}`;
    primaryCta.parentElement.insertAdjacentElement("afterend", note);
  }
});
