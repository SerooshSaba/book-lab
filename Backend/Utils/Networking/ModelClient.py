import asyncio
import json
import os
import random
from abc import ABC, abstractmethod

import httpx


async def _request_with_retry(client: httpx.AsyncClient, url: str, headers: dict, payload: dict):
    total_input_tokens = 0
    total_output_tokens = 0

    for attempt in range(3):
        try:
            response = await client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            response_json = response.json()
            usage = response_json.get("usage", {})
            total_input_tokens += usage.get("prompt_tokens", 0)
            total_output_tokens += usage.get("completion_tokens", 0)
            content = response_json["choices"][0]["message"]["content"]
            return json.loads(content), total_input_tokens, total_output_tokens
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
            if attempt == 2:
                raise
            await asyncio.sleep(2 ** attempt + random.uniform(0, 0.5))


class ModelClient(ABC):
    @abstractmethod
    async def request(self, system: str, prompt: str, temperature: float):
        pass


class DeepSeek(ModelClient):
    def __init__(self, client: httpx.AsyncClient, model: str):
        self.client = client
        self.model = model

    async def request(self, system: str, prompt: str, temperature: float):
        return await _request_with_retry(
            client=self.client,
            url="https://api.deepseek.com/chat/completions",
            headers={"Authorization": f"Bearer {os.environ['DEEPSEEK_KEY'].strip()}"},
            payload={
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
                "temperature": temperature,
                "thinking": {"type": "disabled"},
                "response_format": {"type": "json_object"},
            },
        )
