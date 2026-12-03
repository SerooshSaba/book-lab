import os
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, BackgroundTasks, Body, HTTPException, status
from fastapi.responses import FileResponse

from Processes.GenerateProcess import generate_background_job
from Services.LocalJobStore import audio_path, get_job, update_job


router = APIRouter()


@router.post("", status_code=status.HTTP_202_ACCEPTED)
async def generate(
    background_tasks: BackgroundTasks,
    prompt: Annotated[str, Body(embed=True, min_length=1, max_length=1000)],
):
    prompt = prompt.strip()
    if not prompt:
        raise HTTPException(status_code=422, detail="Enter a prompt to generate an audiobook.")

    required_settings = ("DEEPSEEK_KEY", "ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID")
    missing = [name for name in required_settings if not os.getenv(name, "").strip()]
    if missing:
        raise HTTPException(status_code=503, detail=f"Missing configuration: {', '.join(missing)}")

    job_id = str(uuid4())
    update_job(job_id, status="queued", stage="queued")
    background_tasks.add_task(generate_background_job, job_id, prompt)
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
