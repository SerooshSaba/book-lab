import os
from enum import Enum
from pathlib import Path

from Services.LocalJobStore import DATA_DIR, write_atomically


class Provider(str, Enum):
    OPENAI = "openai"
    ELEVENLABS = "elevenlabs"


CREDENTIALS_DIR = DATA_DIR / "credentials"


def _key_path(provider: Provider) -> Path:
    return CREDENTIALS_DIR / f"{provider.value}.key"


def _read_saved_key(provider: Provider) -> str:
    try:
        return _key_path(provider).read_text(encoding="utf-8").strip()
    except FileNotFoundError:
        return ""


def _read_environment_key(provider: Provider) -> str:
    return os.getenv(f"{provider.value.upper()}_API_KEY", "").strip()


def get_api_key(provider: Provider) -> str:
    return _read_saved_key(provider) or _read_environment_key(provider)


def key_source(provider: Provider) -> str:
    if _read_saved_key(provider):
        return "saved"
    return "environment" if _read_environment_key(provider) else "missing"


def save_api_key(provider: Provider, key: str):
    CREDENTIALS_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    write_atomically(_key_path(provider), key.encode("utf-8"))


def remove_api_key(provider: Provider):
    _key_path(provider).unlink(missing_ok=True)
