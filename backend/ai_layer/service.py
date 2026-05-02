from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Optional

from .connector import OllamaClient
from . import prompts


def _strip_code_fences(text: str) -> str:
    cleaned = (text or "").strip()
    cleaned = re.sub(r"^```(?:txt|text|markdown|md|html)?\s*", "", cleaned, flags=re.I)
    cleaned = re.sub(r"\s*```\s*$", "", cleaned)
    return cleaned.strip()


@dataclass
class AIResult:
    text: str


class AIService:
    def __init__(self, client: Optional[OllamaClient] = None):
        self.client = client or OllamaClient()

    def run(self, user_prompt: str) -> AIResult:
        text = self.client.chat(prompts.SYSTEM_PROMPT, user_prompt)
        return AIResult(text=_strip_code_fences(text))

    def generate_resume(self, user_input: str) -> AIResult:
        prompt = prompts.RESUME_GENERATION_PROMPT.format(user_input=user_input)
        return self.run(prompt)

    def improve_resume(self, resume_text: str, instructions: str = "") -> AIResult:
        prompt = prompts.RESUME_IMPROVEMENT_PROMPT.format(resume_text=resume_text)
        if instructions:
            prompt = f"{prompt}\n\nAdditional Instructions:\n{instructions.strip()}\n"
        return self.run(prompt)

    def enhance_project(self, project_input: str) -> AIResult:
        prompt = prompts.PROJECT_ENHANCER_PROMPT.format(project_input=project_input)
        return self.run(prompt)

    def optimize_skills(self, skills_input: str) -> AIResult:
        prompt = prompts.SKILLS_OPTIMIZER_PROMPT.format(skills_input=skills_input)
        return self.run(prompt)

    def generate_summary(self, user_input: str) -> AIResult:
        prompt = prompts.SUMMARY_PROMPT.format(user_input=user_input)
        return self.run(prompt)

    def enhance_experience(self, experience_input: str) -> AIResult:
        prompt = prompts.EXPERIENCE_PROMPT.format(experience_input=experience_input)
        return self.run(prompt)

    def ats_score(self, resume_text: str, job_description: str) -> AIResult:
        prompt = prompts.ATS_SCORE_PROMPT.format(
            resume_text=resume_text,
            job_description=job_description or "",
        )
        return self.run(prompt)

    def tailor_job(self, resume_text: str, job_description: str) -> AIResult:
        prompt = prompts.JOB_TAILOR_PROMPT.format(
            resume_text=resume_text,
            job_description=job_description or "",
        )
        return self.run(prompt)

    def extract_keywords(self, job_description: str) -> AIResult:
        prompt = prompts.KEYWORD_EXTRACTION_PROMPT.format(job_description=job_description or "")
        return self.run(prompt)

    def format_resume(self, resume_text: str) -> AIResult:
        prompt = prompts.FORMAT_PROMPT.format(resume_text=resume_text)
        return self.run(prompt)

    def cover_letter(self, resume_text: str, job_description: str) -> AIResult:
        prompt = prompts.COVER_LETTER_PROMPT.format(
            resume_text=resume_text,
            job_description=job_description or "",
        )
        return self.run(prompt)

    def interview_prep(self, resume_text: str, job_description: str) -> AIResult:
        prompt = prompts.INTERVIEW_PROMPT.format(
            resume_text=resume_text,
            job_description=job_description or "",
        )
        return self.run(prompt)
