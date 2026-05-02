# 🚀 Nahsan — Premium AI Career Workspace

Nahsan is a state-of-the-art, end-to-end career platform that leverages advanced AI to help professionals land their dream jobs. It goes beyond simple resume building by providing a complete suite of ATS optimization, narrative crafting, and interview preparation tools.

## 🛠️ Technology Stack

- **Frontend:** HTML5, Vanilla JavaScript (ES6+), and custom CSS3.
- **Design System:** "Nahsan Glassmorphism" — a premium UI framework with fluid animations and a high-end dark theme.
- **Backend:** Python 3.10+ with **Flask** (API Layer).
- **Database & Auth:** **Supabase** (PostgreSQL) for secure user data and authentication.
- **AI Infrastructure:**
  - **Local AI:** **Ollama** (running the `gemma3` model) for privacy-focused processing.
  - **Cloud AI:** **Puter.js** for additional AI-driven capabilities.
- **PDF Engine:** `html2pdf.js` for pixel-perfect, recruiter-ready downloads.
- **Testing:** **Playwright** & **Selenium** for robust E2E validation.

## 🌟 Core Features

### 1. Modern Resume Builder
- **100 Template Combinations:** 10 professional layouts (Apex, Signal, Summit, etc.) paired with 10 elegant color palettes.
- **Real-time Generation:** Watch your resume being crafted live by AI.
- **Interactive Editor:** Seamlessly edit every section with instant preview.

### 2. ATS Optimizer (Beat the Bots)
- **Keyword Extraction:** Automatically identifies missing skills from job descriptions.
- **Scoring Engine:** Provides an "ATS Match Score" with actionable suggestions for improvement.
- **Smart Rewrite:** One-click enhancement of bullet points to emphasize impact signals (%, $, +).

### 3. Cover Letter Architect
- **Context-Aware:** Analyzes your resume and the target job description to weave a compelling professional narrative.
- **Customizable Tone:** Generates industry-specific letters in seconds.

### 4. Interview Prep (The Final Step)
- **Role-Specific Prep:** Generates custom Q&A sets, behavioral scenarios, and technical challenges tailored to your profile and the role.

## 📁 Directory Structure

- `index.html`: Premium landing page with scroll-reveal animations.
- `/backend`: Flask API service, AI service layer (`ai_layer`), and resume rendering logic.
- `/js`: The brain of the frontend (auth, resume building, AI streaming).
- `/css`: The design system (glassmorphism and layout modules).
- `/assets`: Project logos, icons, and marketing visuals.
- `/tests`: Automated test suites for stability.

## 🚀 Getting Started

1.  **Backend Setup:**
    ```bash
    pip install -r backend/requirements.txt
    python backend/main.py
    ```
2.  **AI Setup:** Ensure **Ollama** is running locally and you have pulled the model (`ollama pull gemma3`).
3.  **Frontend:** Open `index.html` via a local server (like Live Server) or access it via the Flask backend.

---
*Built with precision for the modern professional.*
