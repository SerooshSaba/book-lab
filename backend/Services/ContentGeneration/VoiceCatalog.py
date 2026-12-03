import json
from pathlib import Path


CATALOG_PATH = Path(__file__).with_name("voices.json")


def get_voice_catalog() -> dict:
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
