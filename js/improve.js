// ============================================================
// Nahsan — Improve Resume Logic
// ============================================================

let optimizedResumeHTML = "";

document.addEventListener("DOMContentLoaded", async () => {
  await checkAuth();

  const currentResume = document.getElementById("current-resume");
  const targetJd = document.getElementById("target-jd");
  const instructionsInput = document.getElementById("improve-instructions");
  const resultsSection = document.getElementById("results-section");
  const analysisContent = document.getElementById("analysis-content");
  const optimizedContent = document.getElementById("optimized-content");

  const latestResume = await NahsanRuntime.getLatestResumeText();
  if (latestResume && !currentResume.value.trim()) {
    currentResume.value = latestResume;
    showToast("Loaded your latest saved resume into the improver.", "info");
  }

  const savedDraft = NahsanRuntime.getDraft("builder-workspace");
  if (savedDraft?.jobDesc && !targetJd.value.trim()) {
    targetJd.value = savedDraft.jobDesc;
  }

  document.getElementById("improve-file-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      currentResume.value = await file.text();
      showToast("File loaded!", "success");
    } catch (_) {
      showToast("Could not read file", "error");
    }
  });

  window.switchTab = function switchTab(tab) {
    document.querySelectorAll(".result-tab").forEach((button) => button.classList.remove("active"));
    document.querySelector(`[data-tab="${tab}"]`)?.classList.add("active");
    document.getElementById("tab-analysis").classList.toggle("hidden", tab !== "analysis");
    document.getElementById("tab-optimized").classList.toggle("hidden", tab !== "optimized");
  };

  document.getElementById("analyze-btn")?.addEventListener("click", async () => {
    const resume = currentResume.value.trim();
    const jd = targetJd.value.trim();

    if (!resume) return showToast("Please paste your resume first.", "error");
    if (!jd) return showToast("Please paste a job description.", "error");

    const analyzeText = document.getElementById("analyze-text");
    const analyzeLoader = document.getElementById("analyze-loader");

    analyzeText.classList.add("hidden");
    analyzeLoader.classList.remove("hidden");
    resultsSection.classList.remove("hidden");
    switchTab("analysis");

    analysisContent.innerHTML = `
      <div class="loader-center">
        <div class="loader loader-lg" style="border-color: rgba(99,102,241,.3); border-top-color: #6366f1;"></div>
      </div>`;

    try {
      await analyzeATSScore(resume, jd, analysisContent);
      showToast("ATS analysis complete!", "success");
    } catch (error) {
      analysisContent.innerHTML = `<p style="color:#f87171;">Analysis failed: ${error.message}</p>`;
      showToast("Analysis failed", "error");
    } finally {
      analyzeText.classList.remove("hidden");
      analyzeLoader.classList.add("hidden");
    }
  });

  document.getElementById("optimize-btn")?.addEventListener("click", async () => {
    const resume = currentResume.value.trim();
    const jd = targetJd.value.trim();
    const instructions = instructionsInput.value.trim();

    if (!resume) return showToast("Please paste your resume first.", "error");

    const optimizeText = document.getElementById("optimize-text");
    const optimizeLoader = document.getElementById("optimize-loader");

    optimizeText.classList.add("hidden");
    optimizeLoader.classList.remove("hidden");
    resultsSection.classList.remove("hidden");
    switchTab("optimized");

    optimizedContent.innerHTML = `
      <div style="text-align:center; padding: 3rem; color: #64748b;">
        <div class="loader loader-lg" style="margin: 0 auto 16px; border-color: rgba(16,185,129,.3); border-top-color: #10b981;"></div>
        <p>Processing optimization...</p>
      </div>`;

    try {
      const fullInstructions = [instructions, jd ? `Target job description:\n${jd}` : ""]
        .filter(Boolean)
        .join("\n\n");
      optimizedResumeHTML = await improveResume(resume, fullInstructions, optimizedContent);
      showToast("Resume optimized!", "success");
    } catch (error) {
      optimizedContent.innerHTML = `<p style="color:#f87171;">Optimization failed: ${error.message}</p>`;
      showToast("Optimization failed", "error");
    } finally {
      optimizeText.classList.remove("hidden");
      optimizeLoader.classList.add("hidden");
    }
  });

  window.downloadOptimized = function downloadOptimized() {
    if (!optimizedResumeHTML) return showToast("No optimized resume yet.", "error");
    if (typeof html2pdf === "undefined") return showToast("PDF export is unavailable right now.", "error");

    const element = document.getElementById("resume-output-container");
    const opt = {
      margin: 0,
      filename: "Nahsan_Optimized_Resume.pdf",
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
  };

  window.saveOptimized = async function saveOptimized() {
    if (!optimizedResumeHTML) return showToast("No optimized resume to save.", "error");
    const user = await checkAuth();
    if (!user) return;

    try {
      await NahsanRuntime.saveResumeRecord({
        user_id: user.id,
        resume_text: optimizedResumeHTML,
        title: "Optimized Resume",
        template: savedDraft?.template || "Modern Minimalist",
        source: "improver",
      });
      showToast("Optimized resume saved!", "success");
    } catch (error) {
      showToast("Save failed: " + error.message, "error");
    }
  };
});
