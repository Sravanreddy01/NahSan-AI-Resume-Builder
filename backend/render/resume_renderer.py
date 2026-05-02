from __future__ import annotations

import re
from dataclasses import dataclass
from html import escape
from typing import Dict, List, Tuple

from .template_catalog import normalize_template_id, split_template_id, theme_for


SECTION_MAP = {
    "professional summary": "summary",
    "summary": "summary",
    "skills": "skills",
    "education": "education",
    "experience": "experience",
    "work experience": "experience",
    "projects": "projects",
    "certifications": "certifications",
    "achievements": "certifications",
    "certifications / achievements": "certifications",
    "certifications & achievements": "certifications",
    "contact information": "contact",
    "contact": "contact",
    "languages": "languages",
}


def _norm_heading(line: str) -> str:
    text = (line or "").strip()
    text = re.sub(r"^\d+\.\s*", "", text)
    text = re.sub(r"[:\-–—]+$", "", text).strip()
    return re.sub(r"\s+", " ", text).lower()


def _is_heading(line: str) -> Tuple[bool, str]:
    key = _norm_heading(line)
    if key in SECTION_MAP:
        return True, SECTION_MAP[key]
    return False, ""


@dataclass
class ParsedResume:
    name: str
    contact_lines: List[str]
    sections: Dict[str, List[str]]


def parse_resume_text(text: str) -> ParsedResume:
    raw_lines = (text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")
    lines = [ln.strip() for ln in raw_lines]

    header_lines: List[str] = []
    sections: Dict[str, List[str]] = {
        "summary": [],
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "certifications": [],
        "languages": [],
    }

    current = "header"
    for ln in lines:
        is_head, sec = _is_heading(ln)
        if is_head and sec != "contact":
            current = sec
            continue
        if current == "header":
            if ln != "":
                header_lines.append(ln)
        else:
            sections[current].append(ln)

    name = header_lines[0] if header_lines else "Your Name"
    contact_lines = header_lines[1:] if len(header_lines) > 1 else []
    return ParsedResume(name=name, contact_lines=contact_lines, sections=sections)


def _split_blocks(lines: List[str]) -> List[List[str]]:
    blocks: List[List[str]] = []
    current: List[str] = []
    for ln in lines:
        if ln.strip() == "":
            if current:
                blocks.append(current)
                current = []
            continue
        current.append(ln)
    if current:
        blocks.append(current)
    return blocks


def _split_bullets(lines: List[str]) -> Tuple[List[str], List[str]]:
    bullets: List[str] = []
    rest: List[str] = []
    for ln in lines:
        m = re.match(r"^[-*•]\s+(.*)$", ln.strip())
        if m:
            bullets.append(m.group(1).strip())
        else:
            rest.append(ln.strip())
    return bullets, rest


def _render_section_heading(title: str, theme: Dict[str, str]) -> str:
    return f'<h2 class="nr-h2" style="border-color:{escape(theme["divider"])}">{escape(title)}</h2>'


def render_resume_html(resume_text: str, template_id: str) -> str:
    template_id = normalize_template_id(template_id)
    layout, _palette = split_template_id(template_id)
    theme = theme_for(template_id)
    parsed = parse_resume_text(resume_text)

    contact_inline = " | ".join([c for c in parsed.contact_lines if c.strip()])

    # Layout rules: a couple of layouts render a sidebar.
    two_col = layout.id in {"vector", "atlas"}
    sidebar_first = layout.id in {"vector"}

    def render_contact() -> str:
        if not contact_inline:
            return ""
        return f'<div class="nr-contact">{escape(contact_inline)}</div>'

    def render_summary() -> str:
        raw = " ".join([ln for ln in parsed.sections.get("summary", []) if ln.strip()])
        if not raw:
            return ""
        return f'{_render_section_heading("Professional Summary", theme)}<p class="nr-p">{escape(raw)}</p>'

    def render_skills() -> str:
        lines = [ln for ln in parsed.sections.get("skills", []) if ln.strip()]
        if not lines:
            return ""
        joined = " ".join(lines)
        items = [it.strip() for it in re.split(r"[,|]\s*", joined) if it.strip()]
        if not items:
            items = [joined]
        pills = "".join(
            f'<span class="nr-pill" style="background:{escape(theme["accent_soft"])};color:{escape(theme["accent"])}">{escape(it)}</span>'
            for it in items[:24]
        )
        return f'{_render_section_heading("Skills", theme)}<div class="nr-pills">{pills}</div>'

    def render_list_section(key: str, title: str) -> str:
        lines = [ln for ln in parsed.sections.get(key, []) if ln.strip()]
        if not lines:
            return ""
        lis = "".join(f"<li>{escape(ln)}</li>" for ln in lines[:30])
        return f'{_render_section_heading(title, theme)}<ul class="nr-ul">{lis}</ul>'

    def render_blocks_section(key: str, title: str) -> str:
        blocks = _split_blocks(parsed.sections.get(key, []))
        if not blocks:
            return ""
        rendered_blocks: List[str] = []
        for block in blocks[:12]:
            bullets, rest = _split_bullets(block[1:] if len(block) > 1 else [])
            heading = escape(block[0])
            meta = escape(rest[0]) if rest else ""
            rest_text = " ".join(rest[1:]) if len(rest) > 1 else ""

            parts = [f'<div class="nr-block">', f'<div class="nr-block-head"><div class="nr-block-title">{heading}</div>']
            if meta:
                parts.append(f'<div class="nr-block-meta" style="color:{escape(theme["accent"])}">{meta}</div>')
            parts.append("</div>")
            if rest_text:
                parts.append(f'<div class="nr-block-sub">{escape(rest_text)}</div>')
            if bullets:
                parts.append('<ul class="nr-ul">')
                parts.extend([f"<li>{escape(b)}</li>" for b in bullets[:8]])
                parts.append("</ul>")
            parts.append("</div>")
            rendered_blocks.append("".join(parts))

        return f'{_render_section_heading(title, theme)}<div class="nr-blocks">{"".join(rendered_blocks)}</div>'

    main_parts: List[str] = [render_summary(), render_blocks_section("experience", "Experience"), render_blocks_section("projects", "Projects")]
    side_parts: List[str] = [render_contact(), render_skills(), render_list_section("education", "Education"), render_list_section("certifications", "Certifications"), render_list_section("languages", "Languages")]

    main_html = "".join([p for p in main_parts if p])
    side_html = "".join([p for p in side_parts if p])

    body = ""
    if two_col:
        if sidebar_first:
            body = f'<div class="nr-grid"><aside class="nr-side">{side_html}</aside><section class="nr-main">{main_html}</section></div>'
        else:
            body = f'<div class="nr-grid"><section class="nr-main">{main_html}</section><aside class="nr-side">{side_html}</aside></div>'
    else:
        body = f'{side_html}{main_html}'

    css = f"""
<style>
  .nahsan-resume {{
    --accent: {theme["accent"]};
    --accentSoft: {theme["accent_soft"]};
    --divider: {theme["divider"]};
    --text: {theme["text"]};
    --muted: {theme["muted"]};
    --surface: {theme["surface"]};
    font-family: {theme["font"]};
    background: var(--surface);
    color: var(--text);
    width: 210mm;
    min-height: 297mm;
    padding: 16mm 16mm;
    box-sizing: border-box;
    line-height: 1.55;
  }}

  .nr-header {{
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
    border-bottom: 2px solid var(--divider);
    padding-bottom: 10px;
    margin-bottom: 12px;
  }}

  .nr-name {{
    margin: 0;
    font-size: 26px;
    line-height: 1.12;
    font-weight: 900;
    letter-spacing: -0.01em;
  }}

  .nr-contact {{
    font-size: 11px;
    color: var(--muted);
    margin-top: 6px;
  }}

  .nr-h2 {{
    margin: 14px 0 8px;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    font-weight: 900;
    color: var(--accent);
    border-bottom: 1px solid var(--divider);
    padding-bottom: 6px;
  }}

  .nr-p {{
    margin: 0;
    font-size: 11.5px;
    color: var(--text);
  }}

  .nr-ul {{
    margin: 6px 0 0 18px;
    padding: 0;
    font-size: 11.2px;
    color: var(--text);
  }}
  .nr-ul li {{ margin: 3px 0; }}

  .nr-pills {{
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }}
  .nr-pill {{
    font-size: 10.5px;
    padding: 6px 10px;
    border-radius: 999px;
    font-weight: 800;
  }}

  .nr-blocks {{ display: grid; gap: 10px; }}
  .nr-block {{
    border: 1px solid rgba(15, 23, 42, 0.10);
    border-left: 4px solid var(--accent);
    border-radius: 10px;
    padding: 10px 12px;
  }}
  .layout-ledger .nr-block {{
    border: none;
    border-left: 2px solid rgba(15, 23, 42, 0.20);
    border-radius: 0;
    padding: 8px 0 8px 10px;
  }}

  .nr-block-head {{
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: baseline;
    flex-wrap: wrap;
  }}
  .nr-block-title {{
    font-weight: 900;
    font-size: 12px;
  }}
  .nr-block-meta {{
    font-weight: 900;
    font-size: 10.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }}
  .nr-block-sub {{
    margin-top: 6px;
    font-size: 11px;
    color: var(--muted);
  }}

  .nr-grid {{
    display: grid;
    grid-template-columns: 2.2fr 1fr;
    gap: 16px;
  }}
  .nr-side {{
    padding-left: 10px;
    border-left: 1px solid rgba(15, 23, 42, 0.10);
  }}
  .layout-vector .nr-grid {{
    grid-template-columns: 1fr 2.3fr;
  }}
  .layout-vector .nr-side {{
    border-left: none;
    border-right: 1px solid rgba(15, 23, 42, 0.10);
    padding-left: 0;
    padding-right: 10px;
  }}
</style>
""".strip()

    header = f"""
<div class="nr-header">
  <div>
    <h1 class="nr-name" style="color:{escape(theme["accent"])}">{escape(parsed.name)}</h1>
    {render_contact() if not two_col else ""}
  </div>
</div>
""".strip()

    wrapper = f"""
{css}
<div class="nahsan-resume layout-{escape(layout.id)}" data-template="{escape(template_id)}">
  {header}
  {body}
</div>
""".strip()

    return wrapper

