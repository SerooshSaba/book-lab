import json
import os
from pathlib import Path
from tempfile import mkstemp
from threading import Lock


DATA_DIR = Path(__file__).resolve().parents[2] / "data"
JOBS_FILE = DATA_DIR / "jobs.txt"
_jobs_lock = Lock()


def _read_jobs():
    try:
        return json.loads(JOBS_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def write_atomically(path: Path, content: bytes):
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, name = mkstemp(dir=path.parent)
    temporary_path = Path(name)
    try:
        with os.fdopen(descriptor, "wb") as temporary_file:
            temporary_file.write(content)
        temporary_path.replace(path)
    finally:
        temporary_path.unlink(missing_ok=True)


def _write_jobs(jobs: dict):
    write_atomically(JOBS_FILE, json.dumps(jobs, ensure_ascii=False, indent=2).encode("utf-8"))


def get_job(job_id: str):
    return _read_jobs().get(job_id)


def delete_job(job_id: str):
    """Delete a finished job and its audio, returning whether it existed."""
    with _jobs_lock:
        jobs = _read_jobs()
        job = jobs.get(job_id)
        if job is None:
            return False
        if job.get("status") in {"queued", "running"}:
            raise ValueError("A generation in progress cannot be deleted.")

        jobs.pop(job_id)
        _write_jobs(jobs)
        audio_path(job_id).unlink(missing_ok=True)
        return True


def update_job(job_id: str, **fields):
    with _jobs_lock:
        jobs = _read_jobs()
        job = jobs.setdefault(job_id, {"job_id": job_id})
        job.update(fields)
        _write_jobs(jobs)


def fail_interrupted_jobs():
    with _jobs_lock:
        jobs = _read_jobs()
        interrupted = [job for job in jobs.values() if job["status"] in {"queued", "running"}]
        for job in interrupted:
            job.update(status="failed", error="Generation was interrupted by a server restart.")
        if interrupted:
            _write_jobs(jobs)


def audio_path(job_id: str) -> Path:
    return DATA_DIR / "audio" / f"{job_id}.mp3"


def save_audio(job_id: str, audio: bytes):
    write_atomically(audio_path(job_id), audio)
