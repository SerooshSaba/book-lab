# Book Lab

## Installation

Install the frontend and backend dependencies:

```sh
cd frontend
npm install

cd ../Backend
python -m pip install -r requirements.txt
```

Add your `OPENAI_API_KEY` and `ELEVENLABS_API_KEY` to the root `.env` file. Set `ELEVENLABS_VOICE_ID` to use a different ElevenLabs voice.

Run the backend from `Backend/`:

```sh
python -m uvicorn app.main:app --reload --log-level info --access-log
```

In a separate terminal, run the frontend:

```sh
cd frontend
npm run dev
```
