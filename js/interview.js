// ============================================================
// Nahsan — Interview Prep Logic
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {
  await checkAuth();

  const generateBtn = document.getElementById("generate-prep-btn");
  const resumeInput = document.getElementById("interview-resume");
  const jdInput = document.getElementById("interview-jd");
  const resultsSection = document.getElementById("results-section");
  const prepContent = document.getElementById("prep-content");
  const copyBtn = document.getElementById("copy-btn");
  const prepText = document.getElementById("prep-text");
  const prepLoader = document.getElementById("prep-loader");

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

    prepText.classList.add("hidden");
    prepLoader.classList.remove("hidden");
    generateBtn.disabled = true;
    resultsSection.classList.remove("hidden");
    prepContent.classList.add("typing-cursor");
    prepContent.innerHTML = "";

    try {
      await generateInterviewPrep(resume, jd, prepContent);
      showToast("Interview prep generated!", "success");
    } catch (error) {
      prepContent.innerHTML = `<p style="color:#f87171;">Failed to generate: ${error.message}</p>`;
      showToast("Generation failed", "error");
    } finally {
      prepContent.classList.remove("typing-cursor");
      prepText.classList.remove("hidden");
      prepLoader.classList.add("hidden");
      generateBtn.disabled = false;
    }
  });

  copyBtn.addEventListener("click", async () => {
    try {
      const text = prepContent.innerText;
      if (!text) return;
      await navigator.clipboard.writeText(text);
      showToast("Copied to clipboard!", "success");
    } catch (_) {
      showToast("Failed to copy", "error");
    }
  });
});
