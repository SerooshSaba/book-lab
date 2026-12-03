import asyncio
import json
import random

import httpx

DEFAULT_WRITING_MODEL = "gpt-5.4-mini"
WRITING_MODELS = (DEFAULT_WRITING_MODEL, "gpt-6-luna", "gpt-6.2-sol")


class OpenAIContentError(Exception):
    pass


def object_schema(**properties) -> dict:
    return {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }


class ModelClient:
    def __init__(self, client: httpx.AsyncClient, api_key: str, *, model: str = DEFAULT_WRITING_MODEL):
        self.client = client
        self.api_key = api_key
        self.model = model

    async def request(self, system: str, prompt: str, *, name: str, schema: dict) -> tuple[dict, int, int]:
        payload = {
            "model": self.model,
            "instructions": system,
            "input": prompt,
            "store": False,
            "text": {"format": {"type": "json_schema", "name": name, "schema": schema, "strict": True}},
        }

        for attempt in range(3):
            try:
                response = await self.client.post(
                    "https://api.openai.com/v1/responses",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=payload,
                )
                if response.status_code in (401, 403):
                    raise OpenAIContentError("OpenAI could not authorize script generation. Check the saved OpenAI key and its permissions.")
                if response.status_code == 429:
                    raise OpenAIContentError("OpenAI reached a usage limit. Check your OpenAI API quota or try again later.")
                response.raise_for_status()
                body = response.json()
                if body["status"] != "completed":
                    raise ValueError("OpenAI returned an incomplete response.")

                parts = [part for item in body["output"] if item["type"] == "message" for part in item["content"]]
                if any(part["type"] == "refusal" for part in parts):
                    raise OpenAIContentError("OpenAI could not process this topic. Try revising your prompt.")
                output = json.loads("".join(part["text"] for part in parts if part["type"] == "output_text"))
                if not isinstance(output, dict):
                    raise ValueError("OpenAI did not return a JSON object.")
                usage = body["usage"]
                return output, usage["input_tokens"], usage["output_tokens"]
            except httpx.HTTPStatusError as error:
                if error.response.status_code < 500:
                    raise OpenAIContentError("OpenAI could not start script generation. Check your OpenAI API access.") from None
                if attempt == 2:
                    break
            except (httpx.RequestError, ValueError, KeyError, TypeError):
                if attempt == 2:
                    break
            await asyncio.sleep(2 ** attempt + random.uniform(0, 0.5))
        raise OpenAIContentError("OpenAI could not finish writing the script. Try generating again.")
