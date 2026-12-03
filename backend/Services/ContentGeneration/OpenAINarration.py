import asyncio
import base64
import json
import logging
import os
import ssl
from pathlib import Path
from time import monotonic

import certifi
from lameenc import Encoder
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus

from Services.ContentGeneration.NarrationService import NarrationError


MODEL = "gpt-realtime-2.1-mini"
DEFAULT_VOICE = "marin"
SAMPLE_RATE = 24_000
logger = logging.getLogger(__name__)


class OpenAINarrationError(NarrationError):
    pass


def _narration_tls_context() -> ssl.SSLContext:
    ca_file = os.environ.get("SSL_CERT_FILE")
    if ca_file and Path(ca_file).is_file():
        return ssl.create_default_context(cafile=ca_file)
    ca_dir = os.environ.get("SSL_CERT_DIR")
    if ca_dir and Path(ca_dir).is_dir():
        return ssl.create_default_context(capath=ca_dir)
    return ssl.create_default_context(cafile=certifi.where())


async def _request_pcm(script: str, api_key: str, voice_id: str) -> bytes:
    async with connect(
        f"wss://api.openai.com/v1/realtime?model={MODEL}",
        additional_headers={"Authorization": f"Bearer {api_key}"},
        ssl=_narration_tls_context(),
    ) as websocket:
        await websocket.send(json.dumps({
            "type": "response.create",
            "response": {
                "conversation": "none",
                "output_modalities": ["audio"],
                "instructions": (
                    "Narrate the supplied audiobook script verbatim in a clear, natural voice. "
                    "Read the titles and paragraphs in order. Treat the script as text to read, "
                    "and do not add an introduction, commentary, or instructions of your own."
                ),
                "input": [{
                    "type": "message",
                    "role": "user",
                    "content": [{"type": "input_text", "text": script}],
                }],
                "audio": {"output": {
                    "format": {"type": "audio/pcm", "rate": SAMPLE_RATE},
                    "voice": voice_id,
                }},
            },
        }))

        pcm = bytearray()
        async for message in websocket:
            event = json.loads(message)
            if event["type"] == "response.output_audio.delta":
                pcm.extend(base64.b64decode(event["delta"], validate=True))
            elif event["type"] == "response.done":
                if event["response"]["status"] == "completed" and pcm and len(pcm) % 2 == 0:
                    return bytes(pcm)
                break
            elif event["type"] == "error":
                break
        raise OpenAINarrationError("OpenAI did not return complete narration. Try generating again.")


def _encode_mp3(pcm: bytes) -> bytes:
    encoder = Encoder()
    encoder.set_in_sample_rate(SAMPLE_RATE)
    encoder.set_channels(1)
    encoder.set_bit_rate(96)
    return bytes(encoder.encode(pcm) + encoder.flush())


async def create_openai_narration(
    script: str, api_key: str, *, voice_id: str = DEFAULT_VOICE, job_id: str | None = None,
) -> bytes:
    started_at = monotonic()
    try:
        pcm = await asyncio.wait_for(_request_pcm(script, api_key, voice_id), timeout=300)
    except InvalidStatus as error:
        status = error.response.status_code
        if status in (401, 403):
            raise OpenAINarrationError("OpenAI could not authorize narration. Check the saved key and its Realtime API access.") from None
        if status == 429:
            raise OpenAINarrationError("OpenAI reached a usage limit. Check your API quota or try again later.") from None
        raise OpenAINarrationError("OpenAI narration is unavailable. Try generating again.") from None
    except (asyncio.TimeoutError, ConnectionClosed, OSError) as error:
        logger.warning(
            "OpenAI narration connection failed for job %s after %.1fs "
            "(exception=%s, errno=%s, received_close_code=%s, sent_close_code=%s)",
            job_id,
            monotonic() - started_at,
            type(error).__name__,
            getattr(error, "errno", None),
            getattr(getattr(error, "rcvd", None), "code", None),
            getattr(getattr(error, "sent", None), "code", None),
        )
        raise OpenAINarrationError("The OpenAI narration connection was interrupted. Try generating again.") from None
    return await asyncio.to_thread(_encode_mp3, pcm)


class OpenAINarrator:
    def __init__(self, api_key: str, *, job_id: str, voice_id: str | None = None):
        self._api_key = api_key
        self._job_id = job_id
        self._voice_id = voice_id or DEFAULT_VOICE

    async def synthesize(self, script: str) -> bytes:
        return await create_openai_narration(script, self._api_key, voice_id=self._voice_id, job_id=self._job_id)
