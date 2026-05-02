from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any, Dict, List

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from backend.ai_layer.connector import OllamaConfig
from backend.ai_layer.service import AIService
from backend.render.resume_renderer import render_resume_html
from backend.render.template_catalog import LAYOUTS, PALETTES, normalize_template_id


ROOT_DIR = Path(__file__).resolve().parents[1]
load_dotenv(ROOT_DIR / ".env")


def _json_error(message: str, status: int = 400, **extra):
    payload = {"ok": False, "error": message}
    payload.update(extra)
    return jsonify(payload), status


def _strip_output(text: str) -> str:
    cleaned = (text or "").strip()
    cleaned = re.sub(r"^```(?:txt|text|markdown|md|html)?\s*", "", cleaned, flags=re.I)
    cleaned = re.sub(r"\s*```\s*$", "", cleaned)
    return cleaned.strip()


def _score_to_html(text: str) -> str:
    # Converts the ATS_SCORE_PROMPT output into a clean HTML card.
    cleaned = _strip_output(text)
    score = None
    missing: List[str] = []
    suggestions: List[str] = []

    section = None
    for line in cleaned.splitlines():
        ln = line.strip()
        if not ln:
            continue
        m = re.match(r"^score:\s*(\d{1,3})\s*/\s*100", ln, flags=re.I)
        if m:
            score = int(m.group(1))
            section = None
            continue
        if re.match(r"^missing keywords:\s*$", ln, flags=re.I):
            section = "missing"
            continue
        if re.match(r"^suggestions:\s*$", ln, flags=re.I):
            section = "suggestions"
            continue
        if section == "missing" and ln.startswith("-"):
            missing.append(ln.lstrip("-").strip())
        elif section == "suggestions" and ln.startswith("-"):
            suggestions.append(ln.lstrip("-").strip())

    score_value = score if score is not None else 0
    missing_html = "".join(f"<li>{_escape_html(x)}</li>" for x in missing[:18]) or "<li>No missing keywords detected.</li>"
    sugg_html = "".join(f"<li>{_escape_html(x)}</li>" for x in suggestions[:18]) or "<li>Strengthen clarity and add measurable outcomes.</li>"

    return f"""
      <div style="display:grid;gap:14px;">
        <div style="padding:18px;border-radius:18px;background:linear-gradient(135deg, rgba(13,148,136,0.12), rgba(59,130,246,0.08));border:1px solid rgba(15,23,42,0.10);">
          <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:var(--primary,#0d9488);font-weight:900;">ATS Score</div>
          <div style="font-size:48px;font-weight:900;color:var(--text,#0f172a);margin-top:6px;">{score_value}<span style="font-size:18px;color:rgba(71,85,105,0.75);">/100</span></div>
          <div style="font-size:13px;line-height:1.6;color:rgba(71,85,105,0.9);margin-top:6px;">Keyword match, structure, and impact signals combined.</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.7);border:1px solid rgba(15,23,42,0.10);">
            <h3 style="margin:0 0 8px;font-size:13px;color:var(--text,#0f172a);">Missing Keywords</h3>
            <ul style="margin:0 0 0 18px;padding:0;color:rgba(71,85,105,0.95);font-size:12px;line-height:1.7;">{missing_html}</ul>
          </div>
          <div style="padding:16px;border-radius:16px;background:rgba(255,255,255,0.7);border:1px solid rgba(15,23,42,0.10);">
            <h3 style="margin:0 0 8px;font-size:13px;color:var(--text,#0f172a);">Suggestions</h3>
            <ul style="margin:0 0 0 18px;padding:0;color:rgba(71,85,105,0.95);font-size:12px;line-height:1.7;">{sugg_html}</ul>
          </div>
        </div>
      </div>
    """.strip()


def _escape_html(text: str) -> str:
    return (
        (text or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


app = Flask(__name__)
CORS(app)

ai = AIService()
ollama_cfg = OllamaConfig.from_env()


@app.get("/api/health")
def api_health():
    client = ai.client
    available = client.ping()
    models = client.list_models() if available else []
    return jsonify(
        {
            "ok": True,
            "ollama": {
                "host": ollama_cfg.host,
                "model": ollama_cfg.model,
                "available": available,
                "models": models,
            },
        }
    )


@app.get("/api/templates")
def api_templates():
    templates: List[Dict[str, Any]] = []
    for layout in LAYOUTS:
        for palette in PALETTES:
            templates.append(
                {
                    "id": f"{layout.id}-{palette.id}",
                    "name": f"{layout.name} {palette.name}",
                    "layout": layout.id,
                    "palette": palette.id,
                    "accent": palette.accent,
                }
            )
    return jsonify({"ok": True, "templates": templates})


@app.post("/api/ai/resume/generate")
def api_resume_generate():
    body = request.get_json(silent=True) or {}
    user_input = (body.get("user_input") or "").strip()
    job_description = (body.get("job_description") or "").strip()
    template_id = normalize_template_id(body.get("template_id") or "apex-teal")

    if not user_input:
        return _json_error("Missing user_input.")

    # Make the output easier to parse/render consistently.
    wrapped_input = user_input
    if job_description:
        wrapped_input = f"{user_input}\n\nTARGET JOB DESCRIPTION:\n{job_description}"

    try:
        result = ai.generate_resume(wrapped_input)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = render_resume_html(text, template_id)
    return jsonify({"ok": True, "text": text, "html": html, "template_id": template_id})


@app.post("/api/ai/resume/improve")
def api_resume_improve():
    body = request.get_json(silent=True) or {}
    resume_text = (body.get("resume_text") or "").strip()
    instructions = (body.get("instructions") or "").strip()
    template_id = normalize_template_id(body.get("template_id") or "apex-teal")
    if not resume_text:
        return _json_error("Missing resume_text.")

    try:
        result = ai.improve_resume(resume_text, instructions=instructions)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = render_resume_html(text, template_id)
    return jsonify({"ok": True, "text": text, "html": html, "template_id": template_id})


@app.post("/api/ai/ats/score")
def api_ats_score():
    body = request.get_json(silent=True) or {}
    resume_text = (body.get("resume_text") or "").strip()
    job_description = (body.get("job_description") or "").strip()
    if not resume_text:
        return _json_error("Missing resume_text.")
    if not job_description:
        return _json_error("Missing job_description.")

    try:
        result = ai.ats_score(resume_text, job_description)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = _score_to_html(text)
    return jsonify({"ok": True, "text": text, "html": html})


@app.post("/api/ai/job/tailor")
def api_job_tailor():
    body = request.get_json(silent=True) or {}
    resume_text = (body.get("resume_text") or "").strip()
    job_description = (body.get("job_description") or "").strip()
    template_id = normalize_template_id(body.get("template_id") or "apex-teal")
    if not resume_text:
        return _json_error("Missing resume_text.")
    if not job_description:
        return _json_error("Missing job_description.")

    try:
        result = ai.tailor_job(resume_text, job_description)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = render_resume_html(text, template_id)
    return jsonify({"ok": True, "text": text, "html": html, "template_id": template_id})


@app.post("/api/ai/job/keywords")
def api_keywords():
    body = request.get_json(silent=True) or {}
    job_description = (body.get("job_description") or "").strip()
    if not job_description:
        return _json_error("Missing job_description.")

    try:
        result = ai.extract_keywords(job_description)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    keywords = []
    for line in text.splitlines():
        ln = line.strip().lstrip("-").lstrip("•").strip()
        if not ln:
            continue
        keywords.append(ln)
    if not keywords and text:
        keywords = [x.strip() for x in re.split(r"[,|]\s*", text) if x.strip()]
    return jsonify({"ok": True, "text": text, "keywords": keywords[:40]})


@app.post("/api/ai/resume/format")
def api_resume_format():
    body = request.get_json(silent=True) or {}
    resume_text = (body.get("resume_text") or "").strip()
    template_id = normalize_template_id(body.get("template_id") or "apex-teal")
    if not resume_text:
        return _json_error("Missing resume_text.")

    try:
        result = ai.format_resume(resume_text)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = render_resume_html(text, template_id)
    return jsonify({"ok": True, "text": text, "html": html, "template_id": template_id})


@app.post("/api/ai/summary")
def api_summary():
    body = request.get_json(silent=True) or {}
    user_input = (body.get("user_input") or "").strip()
    if not user_input:
        return _json_error("Missing user_input.")
    try:
        result = ai.generate_summary(user_input)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    return jsonify({"ok": True, "text": _strip_output(result.text)})


@app.post("/api/ai/skills/optimize")
def api_skills_optimize():
    body = request.get_json(silent=True) or {}
    skills_input = (body.get("skills_input") or "").strip()
    if not skills_input:
        return _json_error("Missing skills_input.")
    try:
        result = ai.optimize_skills(skills_input)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    return jsonify({"ok": True, "text": _strip_output(result.text)})


@app.post("/api/ai/project/enhance")
def api_project_enhance():
    body = request.get_json(silent=True) or {}
    project_input = (body.get("project_input") or "").strip()
    if not project_input:
        return _json_error("Missing project_input.")
    try:
        result = ai.enhance_project(project_input)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    bullets = []
    for line in text.splitlines():
        ln = line.strip()
        if not ln:
            continue
        ln = ln.lstrip("-").lstrip("•").strip()
        bullets.append(ln)
    return jsonify({"ok": True, "text": text, "bullets": bullets[:8]})


@app.post("/api/ai/experience/enhance")
def api_experience_enhance():
    body = request.get_json(silent=True) or {}
    experience_input = (body.get("experience_input") or "").strip()
    if not experience_input:
        return _json_error("Missing experience_input.")
    try:
        result = ai.enhance_experience(experience_input)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    return jsonify({"ok": True, "text": _strip_output(result.text)})


@app.post("/api/ai/cover-letter")
def api_cover_letter():
    body = request.get_json(silent=True) or {}
    resume_text = (body.get("resume_text") or "").strip()
    job_description = (body.get("job_description") or "").strip()
    if not resume_text:
        return _json_error("Missing resume_text.")
    if not job_description:
        return _json_error("Missing job_description.")
    try:
        result = ai.cover_letter(resume_text, job_description)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = "<div style=\"font-family:Inter,Arial,sans-serif;line-height:1.75;color:#0f172a;\">" + "".join(
        f"<p>{_escape_html(p.strip())}</p>" for p in re.split(r"\n\s*\n", text) if p.strip()
    ) + "</div>"
    return jsonify({"ok": True, "text": text, "html": html})


@app.post("/api/ai/interview")
def api_interview():
    body = request.get_json(silent=True) or {}
    resume_text = (body.get("resume_text") or "").strip()
    job_description = (body.get("job_description") or "").strip()
    if not resume_text:
        return _json_error("Missing resume_text.")
    if not job_description:
        return _json_error("Missing job_description.")
    try:
        result = ai.interview_prep(resume_text, job_description)
    except Exception as exc:
        return _json_error(
            "AI backend unavailable. Make sure Ollama is running and the model is pulled.",
            status=503,
            detail=str(exc),
        )
    text = _strip_output(result.text)
    html = "<div style=\"font-family:Inter,Arial,sans-serif;line-height:1.7;color:#0f172a;white-space:pre-wrap;\">" + _escape_html(text) + "</div>"
    return jsonify({"ok": True, "text": text, "html": html})


# ------------------------------------------------------------
# Static frontend
# ------------------------------------------------------------


@app.get("/")
def serve_index():
    return send_from_directory(ROOT_DIR, "index.html")


@app.get("/<path:asset_path>")
def serve_assets(asset_path: str):
    # Avoid allowing a directory listing; Flask won't list by default, but guard anyway.
    if ".." in asset_path:
        return _json_error("Invalid path.", status=404)
    candidate = ROOT_DIR / asset_path
    if candidate.is_file():
        return send_from_directory(ROOT_DIR, asset_path)
    return _json_error("Not found.", status=404)


def main():
    host = os.getenv("BACKEND_HOST", "127.0.0.1")
    port = int(os.getenv("BACKEND_PORT", "8000"))
    debug = os.getenv("FLASK_DEBUG", "1") == "1"
    app.run(host=host, port=port, debug=debug)


if __name__ == "__main__":
    main()
