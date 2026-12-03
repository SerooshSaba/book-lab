import sys
from contextlib import asynccontextmanager
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from Routes import ApiKeys, Generate
from Services.LocalJobStore import fail_interrupted_jobs

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

@asynccontextmanager
async def lifespan(app: FastAPI):
    fail_interrupted_jobs()
    yield


app = FastAPI(title="Book Lab", lifespan=lifespan)
app.include_router(Generate.router, prefix="/generate")
app.include_router(ApiKeys.router, prefix="/api/settings/keys")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, log_level="info", access_log=True)
