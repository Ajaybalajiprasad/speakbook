"""Success and error envelopes (TRD section 4) and the handlers that produce them."""

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("speakbook")

LANGUAGE_MESSAGE = "must be one of ta te kn ml bn mr gu en"


def ok(data: Any) -> dict[str, Any]:
    return {"success": True, "data": data}


def fail(status: int, code: str, message: str, details: dict[str, Any] | None = None):
    body = {
        "success": False,
        "message": message,
        "error": {"code": code, "details": details or {}},
    }
    return JSONResponse(status_code=status, content=body)


class AppError(Exception):
    def __init__(
        self, status: int, code: str, message: str, details: dict[str, Any] | None = None
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details or {}


def field_errors(errors: Any, prefix: str = "") -> list[dict[str, str]]:
    """Pydantic errors -> [{field, message}]. Never echoes input values (may hold names)."""
    out: list[dict[str, str]] = []
    for err in errors:
        loc = [str(p) for p in err.get("loc", ()) if p != "body"]
        if err.get("type") == "json_invalid":
            loc = []
        field = ".".join(loc)
        if prefix:
            field = f"{prefix}.{field}" if field else prefix
        msg = str(err.get("msg", "invalid"))
        if loc and loc[-1] == "language" and err.get("type") == "literal_error":
            msg = LANGUAGE_MESSAGE
        out.append({"field": field or "body", "message": msg})
    return out


def validation_error(errors: list[dict[str, str]]) -> JSONResponse:
    return fail(400, "VALIDATION_ERROR", "Invalid request", {"errors": errors})


def install_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError):
        return fail(exc.status, exc.code, exc.message, exc.details)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        return validation_error(field_errors(exc.errors()))

    @app.exception_handler(ValidationError)
    async def _pyd_validation(_: Request, exc: ValidationError):
        return validation_error(field_errors(exc.errors()))

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, exc: StarletteHTTPException):
        codes = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}
        return fail(exc.status_code, codes.get(exc.status_code, "HTTP_ERROR"), str(exc.detail))

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception):
        logger.error("unhandled error: %s", type(exc).__name__)
        return fail(500, "INTERNAL_ERROR", "Something went wrong")
