import httpx

from app.config import get_settings


class OllamaGenerationError(RuntimeError):
    pass


async def check_ollama() -> str:
    settings = get_settings()
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            response = await client.get(f"{settings.ollama_base_url.rstrip('/')}/api/tags")
            response.raise_for_status()
        return "running"
    except Exception:
        return "not_running"


async def generate(prompt: str, system: str | None = None) -> str:
    settings = get_settings()
    payload = {
        "model": settings.ollama_model,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0.2, "num_predict": 512},
    }
    if system:
        payload["system"] = system

    try:
        async with httpx.AsyncClient(timeout=settings.ollama_generate_timeout) as client:
            response = await client.post(f"{settings.ollama_base_url.rstrip('/')}/api/generate", json=payload)
            response.raise_for_status()
            data = response.json()
            return str(data.get("response", "")).strip()
    except httpx.TimeoutException as exc:
        raise OllamaGenerationError(
            f"Ollama did not respond within {settings.ollama_generate_timeout:.0f} seconds. "
            "The local model may still be loading or may be too slow on CPU. Try a smaller/faster model."
        ) from exc
    except httpx.HTTPStatusError as exc:
        detail = exc.response.text.strip() or exc.response.reason_phrase
        raise OllamaGenerationError(f"Ollama returned an error: {detail}") from exc
    except httpx.RequestError as exc:
        raise OllamaGenerationError("Could not connect to Ollama. Make sure Ollama is running locally.") from exc
