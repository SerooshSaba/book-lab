from typing import Annotated, Literal
from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, BackgroundTasks, Body, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from Processes.GenerateProcess import generate_background_job
from Routes.ApiKeys import require_local_request
from Services.ContentGeneration.VoiceCatalog import get_voice_catalog
from Services.CredentialStore import Provider, get_api_key
from Services.LocalJobStore import audio_path, delete_job, get_job, update_job
from Utils.Networking.ModelClient import DEFAULT_WRITING_MODEL, WRITING_MODELS, OpenAIContentError, list_writing_models

router = APIRouter()

@router.post("", status_code=status.HTTP_202_ACCEPTED)
async def generate(
    background_tasks: BackgroundTasks,
    request: Request,
    response: Response,
    prompt: Annotated[str, Body(embed=True, min_length=1, max_length=1000)],
    provider: Annotated[Provider, Body()] = Provider.ELEVENLABS,
    writing_model: Annotated[str, Body()] = DEFAULT_WRITING_MODEL,
    minutes: Annotated[Literal[5, 10, 15, 20, 30, 40, 60], Body()] = 5,
    voice_id: Annotated[str | None, Body(min_length=1, max_length=64)] = None,
):
    prompt = prompt.strip()
    if not prompt:
        raise HTTPException(status_code=422, detail="Enter a prompt to generate an audiobook.")

    require_local_request(request, response)
    if writing_model not in WRITING_MODELS:
        raise HTTPException(status_code=422, detail="Choose a supported writing model.")
    if voice_id is not None and not any(voice["id"] == voice_id for voice in get_voice_catalog()[provider.value]["voices"]):
        raise HTTPException(status_code=422, detail="Choose a narration voice for the selected provider.")

    openai_key = get_api_key(Provider.OPENAI)
    if not openai_key:
        raise HTTPException(status_code=503, detail="Save an OpenAI API key in Settings to generate the script.")

    elevenlabs_key = None
    if provider == Provider.ELEVENLABS:
        elevenlabs_key = get_api_key(Provider.ELEVENLABS)
        if not elevenlabs_key:
            raise HTTPException(status_code=503, detail="Save an ElevenLabs API key in Settings or choose OpenAI TTS.")

    job_id = str(uuid4())
    update_job(
        job_id, status="queued", stage="queued", provider=provider.value,
        writing_model=writing_model, minutes=minutes, voice_id=voice_id,
    )
    background_tasks.add_task(
        generate_background_job, job_id, prompt, provider, openai_key, elevenlabs_key,
        writing_model=writing_model, minutes=minutes, voice_id=voice_id,
    )
    return {"job_id": job_id}


@router.get("/models")
async def get_writing_models(request: Request, response: Response):
    require_local_request(request, response)
    key = get_api_key(Provider.OPENAI)
    if not key:
        return {"default": None, "models": [], "needs_key": True}
    try:
        models = await list_writing_models(key)
    except OpenAIContentError as error:
        raise HTTPException(status_code=502, detail=str(error)) from None
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise HTTPException(status_code=502, detail="Couldn’t load writing models from OpenAI. Try again.") from None
    default = DEFAULT_WRITING_MODEL if DEFAULT_WRITING_MODEL in models else next(iter(models), None)
    return {"default": default, "models": models}


@router.get("/voices")
def get_narration_voices():
    return get_voice_catalog()


@router.get("/task")
def generationtask(job_id: UUID):
    job = get_job(str(job_id))
    if job is None:
        raise HTTPException(status_code=404, detail="Generation job not found.")
    return job


@router.get("/audio/{job_id}")
def get_audio(job_id: UUID):
    job = get_job(str(job_id))
    path = audio_path(str(job_id))
    if job is None or job["status"] != "completed" or not path.is_file():
        raise HTTPException(status_code=404, detail="Audiobook audio not found.")
    return FileResponse(path, media_type="audio/mpeg")


@router.delete("/{job_id}")
def remove_generation(job_id: UUID, request: Request, response: Response):
    require_local_request(request, response)
    try:
        deleted = delete_job(str(job_id))
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    if not deleted:
        raise HTTPException(status_code=404, detail="Generation job not found.")
    return {"job_id": str(job_id), "deleted": True}
