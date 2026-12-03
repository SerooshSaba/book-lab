# Book Lab

## Installation

Install the frontend and backend dependencies:

```sh
cd frontend
npm install

cd ../Backend
python -m pip install -r requirements.txt
```

Run the backend from `Backend/`:

```sh
python -m uvicorn app.main:app --reload --log-level info --access-log
```

In a separate terminal, run the frontend:

```sh
cd frontend
npm run dev
```

Go to http://localhost:5173

Add your Openai and ElevenLabs api keys in the settings

Enjoy! :)

## Narration previews

Book Lab serves the bundled MP3s from `frontend/public/audio/narration/`. To refresh the catalog and generate missing previews, run `python -m scripts.generate_voice_samples` from `Backend/` with the provider keys saved in Settings or available in the environment. The script reuses existing MP3s and uses API credits for new ones.

The ElevenLabs previews were generated with [elevenlabs.io](https://elevenlabs.io/) on the free tier for non-commercial use.
