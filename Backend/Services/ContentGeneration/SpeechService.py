import os
import re

import httpx

from Services.ContentGeneration.NarrationService import NarrationError
from Services.CredentialStore import Provider, get_api_key


PAUSE_TAG_PATTERN = re.compile(r"(\[\s*pause\b[^\]]*(?:\]|$))", re.IGNORECASE)
MODEL_ID = "eleven_flash_v2_5"
MAX_CHARACTERS = 40_000
DEFAULT_VOICE_ID = "6WwXjDDEMyNmFG95zycZ"  # Eldrin, an ElevenLabs Infinity voice.


class ElevenLabsNarrationError(NarrationError):
    pass


def build_script(title: str, book: list[dict]) -> str:
    blocks = [title]
    for chapter in book:
        blocks.append(chapter["chapter_title"])
        for section in chapter["sections"]:
            blocks.append(section["section_title"])
            blocks.extend(section["paragraphs"])

    cleaned_blocks = [PAUSE_TAG_PATTERN.sub("", block).strip() for block in blocks]
    return "\n\n".join(block for block in cleaned_blocks if block)


async def create_narration(script: str, client: httpx.AsyncClient, api_key: str | None = None) -> bytes:
    if len(script) > MAX_CHARACTERS:
        raise ValueError("The script exceeds the ElevenLabs request limit.")

    voice_id = os.getenv("ELEVENLABS_VOICE_ID", "").strip() or DEFAULT_VOICE_ID
    response = await client.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
        params={"output_format": "mp3_44100_128"},
        headers={"xi-api-key": api_key or get_api_key(Provider.ELEVENLABS)},
        json={"text": script, "model_id": MODEL_ID},
    )
    if response.status_code in (401, 403):
        raise ElevenLabsNarrationError("ElevenLabs could not authorize narration. Check your saved key, credits, and voice access.")
    if response.status_code == 404:
        raise ElevenLabsNarrationError("The ElevenLabs voice is unavailable. Check ELEVENLABS_VOICE_ID or choose OpenAI TTS.")
    if response.status_code == 429:
        raise ElevenLabsNarrationError("ElevenLabs reached a usage limit. Try again later.")
    response.raise_for_status()
    if not response.content:
        raise ValueError("ElevenLabs returned empty audio.")
    return response.content


class ElevenLabsNarrator:
    def __init__(self, client: httpx.AsyncClient, api_key: str | None):
        self._client = client
        self._api_key = api_key

    async def synthesize(self, script: str) -> bytes:
        return await create_narration(script, self._client, self._api_key)
