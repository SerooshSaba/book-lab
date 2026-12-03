import os
import re

import httpx


PAUSE_TAG_PATTERN = re.compile(r"(\[\s*pause\b[^\]]*(?:\]|$))", re.IGNORECASE)
MODEL_ID = "eleven_flash_v2_5"
MAX_CHARACTERS = 40_000


def build_script(title: str, book: list[dict]) -> str:
    blocks = [title]
    for chapter in book:
        blocks.append(chapter["chapter_title"])
        for section in chapter["sections"]:
            blocks.append(section["section_title"])
            blocks.extend(section["paragraphs"])

    cleaned_blocks = [PAUSE_TAG_PATTERN.sub("", block).strip() for block in blocks]
    return "\n\n".join(block for block in cleaned_blocks if block)


async def create_narration(script: str, client: httpx.AsyncClient) -> bytes:
    if len(script) > MAX_CHARACTERS:
        raise ValueError("The script exceeds the ElevenLabs request limit.")

    voice_id = os.environ["ELEVENLABS_VOICE_ID"].strip()
    response = await client.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
        params={"output_format": "mp3_44100_128"},
        headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"].strip()},
        json={"text": script, "model_id": MODEL_ID},
    )
    response.raise_for_status()
    if not response.content:
        raise ValueError("ElevenLabs returned empty audio.")
    return response.content
