# Book Lab

## How Book Lab writes an audiobook

### 1. Plan the book

OpenAI generates the book concept, then uses it to outline chapters and sections. Each section gets a synopsis and a share of the script’s word budget.

```mermaid
flowchart LR
    prompt["Topic prompt"] --> concept["Book concept<br/>Title, description, and tone"]
    prompt --> outline["Chapter and section outline"]
    concept --> outline
    duration["Target duration"] --> outline
    outline --> plan["Section plan<br/>Synopsis and share of word budget"]
```

### 2. Write the script

OpenAI writes one section at a time in outline order. Each section’s word target is its share of the total script length, budgeted at about 150 words per minute.

```mermaid
flowchart TD
    book["Book concept and outline"] --> write["Write one section"]
    section["Current chapter brief, section synopsis, and word target"] --> write
    write --> paragraphs["Add paragraphs to the draft"]
    paragraphs --> remaining{"More sections?"}
    remaining -->|Yes| context["Advance to the next section<br/>Carry forward earlier synopses and the previous section’s ending"]
    context --> section
    remaining -->|No| script["Assemble the narration script"]
```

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
