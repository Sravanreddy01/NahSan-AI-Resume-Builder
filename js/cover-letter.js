// ============================================================
// Nahsan — Cover Letter Generator Logic
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {
  await checkAuth();

  const generateBtn = document.getElementById("generate-cl-btn");
  const resumeInput = document.getElementById("cl-resume");
  const jdInput = document.getElementById("cl-jd");
  const resultsSection = document.getElementById("results-section");
  const clContent = document.getElementById("cl-content");
  const copyBtn = document.getElementById("copy-btn");
  const clText = document.getElementById("cl-text");
  const clLoader = document.getElementById("cl-loader");

  const latestResume = await NahsanRuntime.getLatestResumeText();
  if (latestResume && !resumeInput.value.trim()) {
    resumeInput.value = latestResume;
  }

  const builderDraft = NahsanRuntime.getDraft("builder-workspace");
  if (builderDraft?.jobDesc && !jdInput.value.trim()) {
    jdInput.value = builderDraft.jobDesc;
  }

  generateBtn.addEventListener("click", async () => {
    const resume = resumeInput.value.trim();
    const jd = jdInput.value.trim();

    if (!resume || !jd) {
      showToast("Please provide both your resume and the job description.", "error");
      return;
    }

    clText.classList.add("hidden");
    clLoader.classList.remove("hidden");
    generateBtn.disabled = true;
    resultsSection.classList.remove("hidden");
    clContent.classList.add("typing-cursor");
    clContent.innerHTML = "";

    try {
      await generateCoverLetter(resume, jd, clContent);
      showToast("Cover letter generated!", "success");
    } catch (error) {
      clContent.innerHTML = `<p style="color:#f87171;">Failed to generate: ${error.message}</p>`;
      showToast("Generation failed", "error");
    } finally {
      clContent.classList.remove("typing-cursor");
      clText.classList.remove("hidden");
      clLoader.classList.add("hidden");
      generateBtn.disabled = false;
    }
  });

  copyBtn.addEventListener("click", async () => {
    try {
      const text = clContent.innerText;
      if (!text) return;
      await navigator.clipboard.writeText(text);
      showToast("Copied to clipboard!", "success");
    } catch (_) {
      showToast("Failed to copy", "error");
    }
  });
});
