// ============================================================
// Nahsan - lightweight landing interactions
// Keeps the assistant useful without running any 3D or cursor effects.
// ============================================================

(function initNahsanVisuals() {
  const toggle = document.getElementById("ai-bubble-toggle");
  const windowEl = document.getElementById("ai-chat-window");
  const input = document.getElementById("chat-input");
  const send = document.getElementById("chat-send");
  const messages = document.getElementById("chat-messages");

  if (!toggle || !windowEl || !input || !send || !messages) return;

  const fallbackResponse = (question) => {
    const lower = question.toLowerCase();
    if (lower.includes("resume") || lower.includes("cv")) {
      return "Use a tight summary, clear sections, action verbs, and numbers. Put the strongest role-relevant evidence near the top.";
    }
    if (lower.includes("ats") || lower.includes("keyword")) {
      return "Paste the job description into the ATS optimizer, then mirror the important role keywords naturally in your summary, skills, and best bullets.";
    }
    if (lower.includes("interview")) {
      return "Prepare three STAR stories: one technical win, one difficult tradeoff, and one ownership moment with a measurable result.";
    }
    if (lower.includes("cover")) {
      return "Open with the target role, connect two relevant achievements to the job need, and close with a confident next-step sentence.";
    }
    return "I can help with resumes, ATS keywords, cover letters, and interview prep. Tell me the role or paste a job description and I will suggest the next move.";
  };

  const askCareerAssistant = async (question) => {
    if (!window.puter || !window.puter.ai || typeof window.puter.ai.chat !== "function") {
      return fallbackResponse(question);
    }

    try {
      const response = await window.puter.ai.chat(
        `You are Nahsan Career AI. Give concise, practical career help for this question: ${question}`
      );
      const text = response?.message?.content || response?.toString?.() || "";
      return text.trim() || fallbackResponse(question);
    } catch (_) {
      return fallbackResponse(question);
    }
  };

  const appendMessage = (text, type) => {
    const div = document.createElement("div");
    div.className = `msg msg-${type}`;
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  };

  const setChatOpen = (open) => {
    windowEl.classList.toggle("active", open);
    if (open) input.focus();
  };

  const handleSend = async () => {
    const value = input.value.trim();
    if (!value) return;

    appendMessage(value, "user");
    input.value = "";

    const thinking = document.createElement("div");
    thinking.className = "msg msg-ai";
    thinking.textContent = "Thinking...";
    messages.appendChild(thinking);
    messages.scrollTop = messages.scrollHeight;

    const answer = await askCareerAssistant(value);
    thinking.remove();
    appendMessage(answer, "ai");
  };

  toggle.addEventListener("click", () => {
    setChatOpen(!windowEl.classList.contains("active"));
  });
  send.addEventListener("click", handleSend);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") handleSend();
  });
})();
