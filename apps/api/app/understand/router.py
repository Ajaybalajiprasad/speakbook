from fastapi import APIRouter, Request

from app.shared.envelope import ok
from app.understand import service
from app.understand.schemas import UnderstandRequest

router = APIRouter()


@router.post("/understand")
async def understand(body: UnderstandRequest, request: Request) -> dict:
    data = await service.understand(body)
    request.state.source = data.source
    return ok(data.model_dump(mode="json"))
