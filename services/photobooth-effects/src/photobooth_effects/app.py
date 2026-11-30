from __future__ import annotations

import io
import logging
import math
import os
import warnings
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.formparsers import MultiPartParser
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from .processing import (
    detect_faces,
    enhance_image,
    get_capabilities,
    get_effect,
    get_effect_catalog,
    NoFaceDetectedError,
    process_image,
)

logger = logging.getLogger("photobooth_effects")
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))
MAX_IMAGE_PIXELS = int(os.getenv("MAX_IMAGE_PIXELS", str(16_000_000)))
SUPPORTED_FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
JPEG_RESPONSE = {
    200: {
        "description": "Processed captured image",
        "content": {"image/jpeg": {"schema": {"type": "string", "format": "binary"}}},
    }
}
if MAX_UPLOAD_BYTES <= 0 or MAX_IMAGE_PIXELS <= 0:
    raise RuntimeError("Upload byte and pixel limits must be positive integers")
# Keep Starlette's bounded multipart upload spool in memory to avoid writing image data to disk.
MultiPartParser.spool_max_size = MAX_UPLOAD_BYTES


@dataclass
class ServiceError(Exception):
    status_code: int
    code: str
    message: str


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


class UploadSizeLimitMiddleware:
    """Cap the entire multipart request before Starlette parses or spools uploads."""

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope.get("method") not in {"POST", "PUT", "PATCH"}:
            await self.app(scope, receive, send)
            return

        raw_length = next(
            (value for key, value in scope.get("headers", []) if key.lower() == b"content-length"),
            None,
        )
        if raw_length is not None:
            try:
                content_length = int(raw_length)
            except ValueError:
                await self._reject(send, 400, "INVALID_CONTENT_LENGTH", "Invalid Content-Length header")
                return
            if content_length < 0:
                await self._reject(send, 400, "INVALID_CONTENT_LENGTH", "Invalid Content-Length header")
                return
            if content_length > self.max_bytes:
                await self._reject(send, 413, "PAYLOAD_TOO_LARGE", "Request exceeds the configured upload limit")
                return

        messages: list[Message] = []
        total_bytes = 0
        while True:
            message = await receive()
            messages.append(message)
            if message["type"] == "http.request":
                total_bytes += len(message.get("body", b""))
                if total_bytes > self.max_bytes:
                    await self._reject(send, 413, "PAYLOAD_TOO_LARGE", "Request exceeds the configured upload limit")
                    return
                if not message.get("more_body", False):
                    break
            elif message["type"] == "http.disconnect":
                return

        index = 0

        async def replay_body() -> Message:
            nonlocal index
            if index < len(messages):
                message = messages[index]
                index += 1
                return message
            return await receive()

        await self.app(scope, replay_body, send)

    @staticmethod
    async def _reject(send: Send, status_code: int, code: str, message: str) -> None:
        response = _error_response(status_code, code, message)
        await response({"type": "http"}, lambda: None, send)


def _configured_origins() -> list[str]:
    raw_origins = os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    )
    origins = [origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()]
    if not origins or "*" in origins:
        raise RuntimeError("CORS_ORIGINS must contain explicit origins and cannot contain '*'")
    for origin in origins:
        parsed = urlsplit(origin)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.netloc
            or parsed.path
            or parsed.query
            or parsed.fragment
            or parsed.username
            or parsed.password
            or " " in origin
        ):
            raise RuntimeError(f"Invalid CORS origin: {origin!r}")
        try:
            parsed.port
        except ValueError as exc:
            raise RuntimeError(f"Invalid CORS origin: {origin!r}") from exc
    return origins


app = FastAPI(
    title="Photobooth Effects Service",
    version="1.0.0",
    description="Processes captured photographs only; this service does not accept camera frames or video streams.",
)
app.add_middleware(UploadSizeLimitMiddleware, max_bytes=MAX_UPLOAD_BYTES)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_configured_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
    max_age=600,
)


@app.middleware("http")
async def add_response_safety_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Cache-Control", "no-store")
    response.headers.setdefault("X-Frame-Options", "DENY")
    return response


@app.exception_handler(ServiceError)
async def service_error_handler(_: Request, exc: ServiceError) -> JSONResponse:
    return _error_response(exc.status_code, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    return _error_response(422, "VALIDATION_ERROR", "Request fields are missing or invalid")


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    messages = {404: "Endpoint not found", 405: "Method not allowed"}
    return _error_response(exc.status_code, f"HTTP_{exc.status_code}", messages.get(exc.status_code, "Request failed"))


@app.exception_handler(Exception)
async def unexpected_error_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled processing service error", exc_info=exc)
    return _error_response(500, "PROCESSING_FAILED", "Image processing failed")


def _decode_image(image_bytes: bytes, declared_type: str | None) -> Image.Image:
    if not image_bytes:
        raise ServiceError(400, "EMPTY_IMAGE", "The uploaded image is empty")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(image_bytes)) as probe:
                image_format = probe.format
                if image_format not in SUPPORTED_FORMATS:
                    raise ServiceError(415, "UNSUPPORTED_IMAGE_FORMAT", "Use a JPEG, PNG, or WebP image")
                expected_type = SUPPORTED_FORMATS[image_format]
                if declared_type and declared_type != "application/octet-stream" and declared_type != expected_type:
                    raise ServiceError(415, "UNSUPPORTED_IMAGE_FORMAT", "Image content does not match the declared content type")
                width, height = probe.size
                if width <= 0 or height <= 0 or width * height > MAX_IMAGE_PIXELS:
                    raise ServiceError(413, "IMAGE_DIMENSIONS_TOO_LARGE", "Image dimensions exceed the configured limit")
                probe.verify()
            with Image.open(io.BytesIO(image_bytes)) as source:
                source.load()
                return ImageOps.exif_transpose(source).convert("RGB")
    except ServiceError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise ServiceError(400, "INVALID_IMAGE", "The uploaded file is not a valid supported image") from None


async def _read_and_decode(file: UploadFile) -> Image.Image:
    try:
        chunks: list[bytes] = []
        total = 0
        while True:
            chunk = await file.read(64 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_UPLOAD_BYTES:
                raise ServiceError(413, "PAYLOAD_TOO_LARGE", "Uploaded image exceeds the configured size limit")
            chunks.append(chunk)
        declared_type = file.content_type
        return await run_in_threadpool(_decode_image, b"".join(chunks), declared_type)
    finally:
        await file.close()


def _encode_jpeg(image: Image.Image) -> bytes:
    output = io.BytesIO()
    image.convert("RGB").save(output, format="JPEG", quality=94, optimize=True, progressive=True)
    return output.getvalue()


def _image_response(image: Image.Image, operation: str, intensity: float | None = None) -> Response:
    content = _encode_jpeg(image)
    headers = {
        "X-Image-Operation": operation,
        "X-Image-Width": str(image.width),
        "X-Image-Height": str(image.height),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
    }
    if intensity is not None:
        headers["X-Effect-Intensity"] = format(intensity, ".6g")
    return Response(
        content=content,
        media_type="image/jpeg",
        headers=headers,
    )


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {"status": "ok", "capabilities": get_capabilities()}


@app.get("/api/effects")
async def effects() -> dict[str, Any]:
    catalog = get_effect_catalog()
    return {
        "effects": [effect for effect in catalog if effect["available"]],
        "unavailableEffects": [effect for effect in catalog if not effect["available"]],
    }


@app.post("/api/effects/process", response_class=Response, responses=JPEG_RESPONSE)
async def process_captured_image(
    image: UploadFile = File(...),
    effect_id: str = Form(..., min_length=1, max_length=64),
    intensity_value: str = Form("1", alias="intensity", max_length=32),
) -> Response:
    try:
        intensity = float(intensity_value)
    except ValueError:
        raise ServiceError(422, "INVALID_INTENSITY", "Intensity must be a finite number from 0 to 1") from None
    if not math.isfinite(intensity) or not 0.0 <= intensity <= 1.0:
        raise ServiceError(422, "INVALID_INTENSITY", "Intensity must be a finite number from 0 to 1")

    effect = get_effect(effect_id)
    if effect is None:
        raise ServiceError(422, "UNKNOWN_EFFECT", "Select an effect listed by GET /api/effects")
    if not effect["available"]:
        raise ServiceError(503, "DEPENDENCY_UNAVAILABLE", effect["unavailableReason"])
    decoded = await _read_and_decode(image)
    try:
        result = await run_in_threadpool(process_image, decoded, effect_id, intensity)
    except RuntimeError as exc:
        raise ServiceError(503, "DEPENDENCY_UNAVAILABLE", str(exc)) from None
    except NoFaceDetectedError as exc:
        raise ServiceError(422, "NO_FACE_DETECTED", str(exc)) from None
    return _image_response(result, effect_id, intensity)


@app.post("/api/effects/enhance", response_class=Response, responses=JPEG_RESPONSE)
async def enhance_captured_image(image: UploadFile = File(...)) -> Response:
    decoded = await _read_and_decode(image)
    try:
        result = await run_in_threadpool(enhance_image, decoded)
    except RuntimeError as exc:
        raise ServiceError(503, "DEPENDENCY_UNAVAILABLE", str(exc)) from None
    return _image_response(result, "enhance")


@app.post("/api/effects/face-detection")
async def face_detection(image: UploadFile = File(...)) -> dict[str, Any]:
    decoded = await _read_and_decode(image)
    try:
        return await run_in_threadpool(detect_faces, decoded)
    except RuntimeError as exc:
        raise ServiceError(503, "DEPENDENCY_UNAVAILABLE", str(exc)) from None
