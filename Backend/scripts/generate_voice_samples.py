"""Refresh the bundled narration samples with Book Lab's narration models."""

import asyncio
import json
import re
from pathlib import Path

import httpx
from dotenv import load_dotenv

from Services.ContentGeneration.NarrationService import NarrationError
from Services.ContentGeneration.OpenAINarration import DEFAULT_VOICE, create_openai_narration
from Services.ContentGeneration.SpeechService import DEFAULT_VOICE_ID, create_narration
from Services.ContentGeneration.VoiceCatalog import CATALOG_PATH
from Services.CredentialStore import Provider, get_api_key
from Services.LocalJobStore import write_atomically


ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "frontend" / "public" / "audio" / "narration"
PASSAGE = "Every map leaves something out. The story begins with what we choose to notice."
OPENAI_VOICES = ("alloy", "ash", "ballad", "cedar", "coral", "echo", "marin", "sage", "shimmer", "verse")


async def elevenlabs_voices(client: httpx.AsyncClient, key: str) -> dict[str, str]:
    voices = {}
    params = {"page_size": 100, "category": "premade"}
    while True:
        response = await client.get("https://api.elevenlabs.io/v2/voices", params=params, headers={"xi-api-key": key})
        response.raise_for_status()
        page = response.json()
        voices.update({
            voice["voice_id"]: voice["name"] for voice in page["voices"]
            if voice["category"] == "premade" and not voice.get("is_legacy")
        })
        if not page["has_more"]:
            break
        token = page.get("next_page_token")
        if not token or token == params.get("next_page_token"):
            raise ValueError("ElevenLabs did not return a new voice page token.")
        params["next_page_token"] = token
    return voices


async def generate_provider(client: httpx.AsyncClient, provider: Provider, key: str) -> dict:
    directory = ASSETS / provider.value
    directory.mkdir(parents=True, exist_ok=True)
    if provider == Provider.OPENAI:
        candidates = {name: name.title() for name in OPENAI_VOICES}
        default = DEFAULT_VOICE
    else:
        candidates = await elevenlabs_voices(client, key)
        default = DEFAULT_VOICE_ID
    limit = asyncio.Semaphore(3 if provider == Provider.OPENAI else 1)

    async def save_sample(voice_id: str, name: str) -> dict | None:
        if not re.fullmatch(r"[a-zA-Z0-9]+", voice_id):
            raise ValueError("Unexpected provider voice ID.")
        path = directory / f"{voice_id}.mp3"
        async with limit:
            try:
                if not path.is_file():
                    if provider == Provider.OPENAI:
                        audio = await create_openai_narration(PASSAGE, key, voice_id=voice_id)
                    else:
                        audio = await create_narration(PASSAGE, client, key, voice_id=voice_id)
                    if not audio.startswith(b"ID3") and (len(audio) < 2 or audio[0] != 255 or audio[1] & 224 != 224):
                        raise ValueError("Provider did not return MP3 audio.")
                    write_atomically(path, audio)
                print(f"{provider.value}: {name} ready", flush=True)
                return {"id": voice_id, "name": name, "preview_url": f"/audio/narration/{provider.value}/{path.name}"}
            except (ValueError, httpx.HTTPError) as error:
                print(f"{provider.value}: {name} failed ({type(error).__name__})", flush=True)
            except NarrationError as error:
                print(f"{provider.value}: {name} failed ({error})", flush=True)
            return None

    results = await asyncio.gather(*(save_sample(voice_id, name) for voice_id, name in candidates.items()))
    voices = sorted((voice for voice in results if voice), key=lambda voice: voice["name"].casefold())
    return {"default": default if any(voice["id"] == default for voice in voices) else None, "voices": voices}


async def main():
    load_dotenv(ROOT / ".env")
    previous = json.loads(CATALOG_PATH.read_text(encoding="utf-8")) if CATALOG_PATH.exists() else {}
    keys = {provider: get_api_key(provider) for provider in Provider}
    async with httpx.AsyncClient(timeout=30) as client:
        attempts = await asyncio.gather(*(
            generate_provider(client, provider, key) for provider, key in keys.items() if key
        ), return_exceptions=True)
    catalog = {}
    results = iter(attempts)
    for provider, key in keys.items():
        result = next(results) if key else None
        if isinstance(result, BaseException):
            print(f"{provider.value}: catalog refresh failed ({type(result).__name__})", flush=True)
        catalog[provider.value] = result if isinstance(result, dict) else previous.get(
            provider.value, {"default": None, "voices": []},
        )
    write_atomically(CATALOG_PATH, (json.dumps(catalog, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))


if __name__ == "__main__":
    asyncio.run(main())
