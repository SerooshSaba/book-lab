# Book Lab backend

Book Lab is a Python FastAPI service that turns a topic prompt into a nonfiction audiobook. It targets about three minutes of audio using a 450-word script budget.

## API

- `POST /generate` accepts `{"prompt": "..."}` and returns HTTP 202 with a `job_id`. Generation runs in a FastAPI background task.
- `GET /generate/task?job_id=<uuid>` returns job status and stage, plus metadata when available, an error on failure, or an audio URL on completion.
- `GET /generate/audio/<uuid>` serves the completed MP3.

## Code and data

- `Backend/app/main.py` creates the app, loads the root `.env`, and mounts the routes in `Backend/Routes/Generate.py`.
- `Backend/Processes/GenerateProcess.py` runs generation. DeepSeek screens the prompt for relevance, appropriateness, and private personal information, then develops the concept, outlines the book, and writes it section by section. ElevenLabs narrates the assembled script using the configured voice. The generation services live in `Backend/Services/`.
- `Backend/Services/LocalJobStore.py` writes job records as JSON to `data/jobs.txt` and saves MP3s to `data/audio/<uuid>.mp3`. On startup, jobs left queued or running are marked failed.

## Run locally

Set `DEEPSEEK_KEY`, `ELEVENLABS_API_KEY`, and `ELEVENLABS_VOICE_ID` in the environment or the root `.env`. From the repository root, run:

```sh
cd Backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```
z3
