from typing import Annotated
from uuid import UUID, uuid4
from fastapi import APIRouter, BackgroundTasks, Body, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from Processes.GenerateProcess import generate_background_job
from Routes.ApiKeys import require_local_request
from Services.CredentialStore import Provider, get_api_key
from Services.LocalJobStore import audio_path, get_job, update_job

router = APIRouter()

@router.post("", status_code=status.HTTP_202_ACCEPTED)
async def generate(
    background_tasks: BackgroundTasks,
    request: Request,
    response: Response,
    prompt: Annotated[str, Body(embed=True, min_length=1, max_length=1000)],
    provider: Annotated[Provider, Body()] = Provider.ELEVENLABS,
):
    prompt = prompt.strip()
    if not prompt:
        raise HTTPException(status_code=422, detail="Enter a prompt to generate an audiobook.")

    require_local_request(request, response)
    openai_key = get_api_key(Provider.OPENAI)
    if not openai_key:
        raise HTTPException(status_code=503, detail="Save an OpenAI API key in Settings to generate the script.")

    elevenlabs_key = None
    if provider == Provider.ELEVENLABS:
        elevenlabs_key = get_api_key(Provider.ELEVENLABS)
        if not elevenlabs_key:
            raise HTTPException(status_code=503, detail="Save an ElevenLabs API key in Settings or choose OpenAI TTS.")

    job_id = str(uuid4())
    update_job(job_id, status="queued", stage="queued", provider=provider.value)
    background_tasks.add_task(generate_background_job, job_id, prompt, provider, openai_key, elevenlabs_key)
    return {"job_id": job_id}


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
