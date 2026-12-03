import logging

import httpx

from Services.BookService import normalize_section_percentages
from Services.ContentGeneration.ConceptService import generate_concept
from Services.ContentGeneration.OutlineService import get_outline, write_outline
from Services.ContentGeneration.SectionService import write_section
from Services.ContentGeneration.SpeechService import build_script, create_narration
from Services.GenerationService import validate_prompt
from Services.LocalJobStore import save_audio, update_job
from Utils.Networking.ModelClient import DeepSeek
from Utils.Tracking.TokenTracker import UsageTracker


BOOK_LENGTH_MINUTES = 3
WORDS_PER_MINUTE = 150
logger = logging.getLogger(__name__)


async def generate_background_job(job_id: str, prompt: str):
    stage = "validating"
    try:
        update_job(job_id, status="running", stage=stage)
        async with httpx.AsyncClient(timeout=httpx.Timeout(120.0, connect=10.0)) as client:
            model = DeepSeek(client, model="deepseek-v4-flash")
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
            book = await write_outline(prompt, metadata, BOOK_LENGTH_MINUTES, tracker, model)
            normalize_section_percentages(book)
            outline = get_outline(book)
            total_words = BOOK_LENGTH_MINUTES * WORDS_PER_MINUTE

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
            audio = await create_narration(build_script(metadata["title"], book), client)

        stage = "saving"
        save_audio(job_id, audio)
        update_job(
            job_id,
            status="completed",
            stage="completed",
            audio_url=f"/generate/audio/{job_id}",
        )
    except Exception as error:
        logger.error("Generation %s failed at %s (%s)", job_id, stage, type(error).__name__)
        update_job(job_id, status="failed", stage=stage, error=f"Generation failed during {stage}.")
