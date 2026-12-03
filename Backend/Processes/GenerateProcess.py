import logging

import httpx

from Services.BookService import normalize_section_percentages
from Services.ContentGeneration.ConceptService import generate_concept
from Services.ContentGeneration.NarrationService import NarrationError, NarrationService
from Services.ContentGeneration.OpenAINarration import OpenAINarrator
from Services.ContentGeneration.OutlineService import get_outline, write_outline
from Services.ContentGeneration.SectionService import write_section
from Services.ContentGeneration.SpeechService import ElevenLabsNarrator, build_script
from Services.CredentialStore import Provider, get_api_key
from Services.GenerationService import validate_prompt
from Services.LocalJobStore import save_audio, update_job
from Utils.Networking.ModelClient import DEFAULT_WRITING_MODEL, ModelClient, OpenAIContentError, OpenAIModelUnavailableError
from Utils.Tracking.TokenTracker import UsageTracker


WORDS_PER_MINUTE = 150
logger = logging.getLogger(__name__)


async def generate_background_job(
    job_id: str, prompt: str, provider: Provider = Provider.ELEVENLABS,
    openai_key: str | None = None, elevenlabs_key: str | None = None,
    *, writing_model: str = DEFAULT_WRITING_MODEL, minutes: int = 5, voice_id: str | None = None,
):
    stage = "validating"
    try:
        update_job(job_id, status="running", stage=stage)
        async with httpx.AsyncClient(timeout=httpx.Timeout(120.0, connect=10.0)) as client:
            openai_key = openai_key or get_api_key(Provider.OPENAI)
            model = ModelClient(client, openai_key, model=writing_model)
            screening_model = ModelClient(client, openai_key)
            try:
                error, input_tokens, output_tokens = await validate_prompt(prompt, screening_model)
            except OpenAIModelUnavailableError:
                if writing_model == DEFAULT_WRITING_MODEL:
                    raise
                error, input_tokens, output_tokens = await validate_prompt(prompt, model)
            if error:
                update_job(job_id, status="failed", error=error)
                return
            tracker = UsageTracker(input_tokens, output_tokens)
            stage = "concept"
            update_job(job_id, stage=stage)
            metadata = await generate_concept(prompt, tracker, model)

            stage = "outline"
            update_job(job_id, stage=stage, metadata=metadata)
            book = await write_outline(prompt, metadata, minutes, tracker, model)
            normalize_section_percentages(book)
            outline = get_outline(book)
            total_words = minutes * WORDS_PER_MINUTE

            stage = "writing"
            update_job(job_id, stage=stage)
            for chapter in book:
                for section in chapter["sections"]:
                    section["paragraphs"] = await write_section(
                        metadata=metadata,
                        outline_compact=outline,
                        book=book,
                        current_chapter_brief=chapter["chapter_brief"],
                        section_title=section["section_title"],
                        current_section_synopsis=section["synopsis"],
                        word_budget=max(1, int(section["percentage"] * total_words)),
                        tracker=tracker,
                        client=model,
                    )

            stage = "narrating"
            update_job(job_id, stage=stage)
            script = build_script(metadata["title"], book)
            narrator: NarrationService
            if provider == Provider.OPENAI:
                narrator = OpenAINarrator(openai_key, job_id=job_id, voice_id=voice_id)
            else:
                narrator = ElevenLabsNarrator(client, elevenlabs_key, voice_id=voice_id)
            audio = await narrator.synthesize(script)

        stage = "saving"
        save_audio(job_id, audio)
        update_job(
            job_id,
            status="completed",
            stage="completed",
            audio_url=f"/generate/audio/{job_id}",
        )
    except (OpenAIContentError, NarrationError) as error:
        update_job(job_id, status="failed", stage=stage, error=str(error))
    except Exception as error:
        logger.error("Generation %s failed at %s (%s)", job_id, stage, type(error).__name__)
        update_job(job_id, status="failed", stage=stage, error=f"Generation failed during {stage}.")
