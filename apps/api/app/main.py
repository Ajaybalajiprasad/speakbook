import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.shared.envelope import install_handlers, ok
from app.speak.router import router as speak_router
from app.transcribe.router import router as transcribe_router
from app.understand.router import router as understand_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("speakbook")

settings = get_settings()
app = FastAPI(title="SpeakBook API")
install_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    allow_credentials=False,
)


@app.middleware("http")
async def access_log(request: Request, call_next):
    """Method, path, status, duration and source only; never bodies, names or audio."""
    start = time.perf_counter()
    response = await call_next(request)
    ms = (time.perf_counter() - start) * 1000
    source = getattr(request.state, "source", "-")
    logger.info(
        "%s %s %s %.0fms source=%s",
        request.method,
        request.url.path,
        response.status_code,
        ms,
        source,
    )
    return response


@app.get("/api/v1/health")
def health() -> dict:
    s = get_settings()
    return ok(
        {"status": "ok", "ai": s.ai_enabled, "model": s.gemini_model if s.ai_enabled else None}
    )


app.include_router(understand_router, prefix="/api/v1")
app.include_router(transcribe_router, prefix="/api/v1")
app.include_router(speak_router, prefix="/api/v1")
