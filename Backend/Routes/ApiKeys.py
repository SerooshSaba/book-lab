from ipaddress import ip_address
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from Services.CredentialStore import Provider, key_source, remove_api_key, save_api_key

def _is_loopback(host: str) -> bool:
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False

def require_local_request(request: Request, response: Response):
    host = request.url.hostname or ""
    origin = request.headers.get("origin")
    fetch_site = request.headers.get("sec-fetch-site")
    if (
        request.client is None
        or not _is_loopback(request.client.host)
        or (host != "localhost" and not _is_loopback(host))
        or (origin is not None and origin != f"{request.url.scheme}://{request.url.netloc}")
        or fetch_site not in (None, "none", "same-origin")
    ):
        raise HTTPException(status_code=403, detail="Use the local Book Lab app for this request.")
    response.headers["Cache-Control"] = "no-store"

router = APIRouter(dependencies=[Depends(require_local_request)])

@router.get("")
def get_key_status() -> dict[Provider, str]:
    return {provider: key_source(provider) for provider in Provider}

@router.put("/{provider}")
async def set_key(provider: Provider, request: Request) -> dict[str, str]:
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
        raise HTTPException(status_code=415, detail="Send the key as JSON.")
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(status_code=422, detail="Enter a valid API key.") from None

    key = body.get("key") if isinstance(body, dict) else None
    key = key.strip() if isinstance(key, str) else ""
    if not key or len(key) > 4096 or not key.isascii() or not key.isprintable() or " " in key:
        raise HTTPException(status_code=422, detail="Enter a valid API key.")

    save_api_key(provider, key)
    return {"source": "saved"}

@router.delete("/{provider}")
def delete_key(provider: Provider) -> dict[str, str]:
    remove_api_key(provider)
    return {"source": key_source(provider)}
