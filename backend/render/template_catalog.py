from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class Layout:
    id: str
    name: str
    font: str


@dataclass(frozen=True)
class Palette:
    id: str
    name: str
    accent: str


LAYOUTS: List[Layout] = [
    Layout(id="apex", name="Apex", font="Inter, Arial, sans-serif"),
    Layout(id="ledger", name="Ledger", font="Arial, Helvetica, sans-serif"),
    Layout(id="signal", name="Signal", font="Inter, Arial, sans-serif"),
    Layout(id="muse", name="Muse", font="Inter, Arial, sans-serif"),
    Layout(id="summit", name="Summit", font="Georgia, 'Times New Roman', serif"),
    Layout(id="vector", name="Vector", font="Inter, Arial, sans-serif"),
    Layout(id="bridge", name="Bridge", font="Inter, Arial, sans-serif"),
    Layout(id="sprint", name="Sprint", font="Inter, Arial, sans-serif"),
    Layout(id="scholar", name="Scholar", font="Georgia, 'Times New Roman', serif"),
    Layout(id="atlas", name="Atlas", font="Inter, Arial, sans-serif"),
]

PALETTES: List[Palette] = [
    Palette(id="teal", name="Teal", accent="#0d9488"),
    Palette(id="sky", name="Sky", accent="#2563eb"),
    Palette(id="coral", name="Coral", accent="#f43f5e"),
    Palette(id="mint", name="Mint", accent="#059669"),
    Palette(id="amber", name="Amber", accent="#f59e0b"),
    Palette(id="graphite", name="Graphite", accent="#111827"),
    Palette(id="cyan", name="Cyan", accent="#0891b2"),
    Palette(id="indigo", name="Indigo", accent="#4f46e5"),
    Palette(id="lime", name="Lime", accent="#65a30d"),
    Palette(id="rose", name="Rose", accent="#be123c"),
]

LEGACY_MAP: Dict[str, str] = {
    "modern minimalist": "apex-teal",
    "ats optimized": "ledger-graphite",
    "google style": "signal-sky",
    "creative glass": "muse-cyan",
    "software engineer": "signal-teal",
    "executive leadership": "summit-graphite",
    "design portfolio": "vector-coral",
    "consultant pro": "bridge-graphite",
    "startup hustler": "sprint-mint",
    "academic researcher": "scholar-graphite",
    "luxury dark": "summit-graphite",
}


def _by_id(items, item_id: str):
    return next((x for x in items if x.id == item_id), None)


def normalize_template_id(value: str) -> str:
    if not value:
        return "apex-teal"

    raw = str(value).strip()
    lower = raw.lower()

    if "-" in lower and lower.count("-") == 1:
        layout_id, palette_id = lower.split("-", 1)
        if _by_id(LAYOUTS, layout_id) and _by_id(PALETTES, palette_id):
            return f"{layout_id}-{palette_id}"

    if lower in LEGACY_MAP:
        return LEGACY_MAP[lower]

    if _by_id(LAYOUTS, lower):
        return f"{lower}-teal"

    if _by_id(PALETTES, lower):
        return f"apex-{lower}"

    return "apex-teal"


def split_template_id(template_id: str) -> Tuple[Layout, Palette]:
    tid = normalize_template_id(template_id)
    layout_id, palette_id = tid.split("-", 1)
    layout = _by_id(LAYOUTS, layout_id) or LAYOUTS[0]
    palette = _by_id(PALETTES, palette_id) or PALETTES[0]
    return layout, palette


def _hex_to_rgb(hex_color: str) -> Optional[Tuple[int, int, int]]:
    value = str(hex_color or "").strip().lstrip("#")
    if len(value) != 6:
        return None
    try:
        r = int(value[0:2], 16)
        g = int(value[2:4], 16)
        b = int(value[4:6], 16)
        return (r, g, b)
    except ValueError:
        return None


def rgba(hex_color: str, alpha: float) -> str:
    rgb = _hex_to_rgb(hex_color)
    if not rgb:
        return f"rgba(13,148,136,{alpha})"
    r, g, b = rgb
    return f"rgba({r},{g},{b},{alpha})"


def theme_for(template_id: str) -> Dict[str, str]:
    layout, palette = split_template_id(template_id)
    tid = normalize_template_id(template_id)
    return {
        "id": tid,
        "layout": layout.id,
        "palette": palette.id,
        "layout_name": layout.name,
        "palette_name": palette.name,
        "accent": palette.accent,
        "accent_soft": rgba(palette.accent, 0.12),
        "divider": rgba(palette.accent, 0.28),
        "surface": "#ffffff",
        "text": "#0f172a",
        "muted": "#475569",
        "font": layout.font,
    }

