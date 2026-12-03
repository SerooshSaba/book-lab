from typing import Annotated
from uuid import UUID, uuid4
from fastapi import APIRouter, BackgroundTasks, Body, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from Processes.GenerateProcess import generate_background_job
from Routes.ApiKeys import require_local_request
from Services.CredentialStore import Provider, get_api_key
from Services.LocalJobStore import audio_path, delete_job, get_job, update_job
from Utils.Networking.ModelClient import DEFAULT_WRITING_MODEL, WRITING_MODELS

router = APIRouter()

@router.post("", status_code=status.HTTP_202_ACCEPTED)
async def generate(
    background_tasks: BackgroundTasks,
    request: Request,
    response: Response,
    prompt: Annotated[str, Body(embed=True, min_length=1, max_length=1000)],
    provider: Annotated[Provider, Body()] = Provider.ELEVENLABS,
    writing_model: Annotated[str, Body()] = DEFAULT_WRITING_MODEL,
):
    prompt = prompt.strip()
    if not prompt:
        raise HTTPException(status_code=422, detail="Enter a prompt to generate an audiobook.")

    require_local_request(request, response)
    if writing_model not in WRITING_MODELS:
        raise HTTPException(status_code=422, detail="Choose a supported writing model.")

    openai_key = get_api_key(Provider.OPENAI)
    if not openai_key:
        raise HTTPException(status_code=503, detail="Save an OpenAI API key in Settings to generate the script.")

    elevenlabs_key = None
    if provider == Provider.ELEVENLABS:
        elevenlabs_key = get_api_key(Provider.ELEVENLABS)
        if not elevenlabs_key:
            raise HTTPException(status_code=503, detail="Save an ElevenLabs API key in Settings or choose OpenAI TTS.")

    job_id = str(uuid4())
    update_job(job_id, status="queued", stage="queued", provider=provider.value, writing_model=writing_model)
    background_tasks.add_task(
        generate_background_job, job_id, prompt, provider, openai_key, elevenlabs_key,
        writing_model=writing_model,
    )
    return {"job_id": job_id}


@router.get("/models")
def get_writing_models():
    return {"default": DEFAULT_WRITING_MODEL, "models": WRITING_MODELS}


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
