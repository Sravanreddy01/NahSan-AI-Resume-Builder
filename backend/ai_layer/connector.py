from __future__ import annotations

import os
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import requests


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None or raw == "":
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw == "":
        return default
    try:
        return int(raw)
    except ValueError:
        return default


@dataclass
class OllamaConfig:
    host: str = "http://localhost:11434"
    model: str = "gemma3:latest"
    timeout_s: int = 120
    temperature: float = 0.2
    num_predict: int = 2048

    @staticmethod
    def from_env() -> "OllamaConfig":
        return OllamaConfig(
            host=os.getenv("OLLAMA_HOST", "http://localhost:11434").rstrip("/"),
            model=os.getenv("OLLAMA_MODEL", "gemma3:latest"),
            timeout_s=_env_int("OLLAMA_TIMEOUT", 120),
            temperature=_env_float("OLLAMA_TEMPERATURE", 0.2),
            num_predict=_env_int("OLLAMA_NUM_PREDICT", 2048),
        )


class OllamaClient:
    def __init__(self, config: Optional[OllamaConfig] = None):
        self.config = config or OllamaConfig.from_env()
        self._session = requests.Session()

    def _post(self, path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        url = f"{self.config.host}{path}"
        resp = self._session.post(url, json=payload, timeout=self.config.timeout_s)
        resp.raise_for_status()
        return resp.json()

    def ping(self) -> bool:
        try:
            resp = self._session.get(f"{self.config.host}/api/tags", timeout=8)
            return resp.status_code == 200
        except Exception:
            return False

    def list_models(self) -> List[str]:
        try:
            data = self._session.get(f"{self.config.host}/api/tags", timeout=12).json()
            models = data.get("models") or []
            names = [m.get("name") for m in models if isinstance(m, dict)]
            return [n for n in names if n]
        except Exception:
            return []

    def chat(
        self,
        system: str,
        user: str,
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        num_predict: Optional[int] = None,
    ) -> str:
        chosen_model = model or self.config.model
        options: Dict[str, Any] = {
            "temperature": self.config.temperature if temperature is None else temperature,
            "num_predict": self.config.num_predict if num_predict is None else num_predict,
        }

        payload = {
            "model": chosen_model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "stream": False,
            "options": options,
        }

        start = time.time()
        data = self._post("/api/chat", payload)
        content = (
            (data.get("message") or {}).get("content")
            if isinstance(data, dict)
            else None
        )
        if not content:
            raise RuntimeError("Ollama returned an empty response.")

        # Helpful debug timing if you run the backend in a console.
        elapsed = time.time() - start
        if elapsed > 8:
            print(f"[ollama] model={chosen_model} took {elapsed:.1f}s")

        return str(content).strip()

