from typing import Protocol


class NarrationError(Exception):
    pass


class NarrationService(Protocol):
    async def synthesize(self, script: str) -> bytes:
        """Return the complete MP3 for a finished script."""
        ...
