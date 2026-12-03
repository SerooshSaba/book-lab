# Book Lab backend

Book Lab is a Python FastAPI service that turns a topic prompt into a nonfiction audiobook. Users can select a target duration of 5, 10, 15, 20, 30, 40, or 60 minutes; scripts are budgeted at about 150 words per minute.

## API

- `POST /generate` accepts a `prompt`, optional `provider` (`openai` or `elevenlabs`, defaulting to `elevenlabs`), and optional `minutes` (5, 10, 15, 20, 30, 40, or 60; default 5). It returns HTTP 202 with a `job_id`. Generation runs in a FastAPI background task.
- `GET /generate/task?job_id=<uuid>` returns job status and stage, plus metadata when available, an error on failure, or an audio URL on completion.
- `GET /generate/audio/<uuid>` serves the completed MP3.

## Code and data

- `backend/app/main.py` creates the app, loads the root `.env`, and mounts the routes in `backend/Routes/Generate.py`.
- `backend/Processes/GenerateProcess.py` runs generation. OpenAI screens the prompt for relevance, appropriateness, and private personal information, then develops the concept, outlines the book, and writes it section by section. The selected OpenAI or ElevenLabs provider narrates the assembled script. The generation services live in `backend/Services/`.
- `backend/Services/LocalJobStore.py` writes job records as JSON to `data/jobs.txt` and saves MP3s to `data/audio/<uuid>.mp3`. On startup, jobs left queued or running are marked failed.

## Run locally

Save an OpenAI API key in Settings for script generation and OpenAI narration. Save an ElevenLabs key as well to use ElevenLabs narration. The backend also accepts `OPENAI_API_KEY` and `ELEVENLABS_API_KEY` through the environment or root `.env`. Set `ELEVENLABS_VOICE_ID` to override the default ElevenLabs voice. From the repository root, run the backend with the following commands.

```sh
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --log-level info --access-log
```
z3
