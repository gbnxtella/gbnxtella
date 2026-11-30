from __future__ import annotations

import hashlib
import os
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

_CV2_IMPORT_ERROR: Exception | None = None
try:
    import cv2
except (ImportError, OSError) as exc:  # Optional CV dependencies are reported by health and the catalog.
    cv2 = None
    _CV2_IMPORT_ERROR = exc

_MEDIAPIPE_IMPORT_ERROR: Exception | None = None
try:
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision as mp_vision
except (ImportError, OSError) as exc:
    mp = mp_python = mp_vision = None
    _MEDIAPIPE_IMPORT_ERROR = exc

FACE_LANDMARKER_MODEL_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"
FACE_LANDMARKER_MODEL_SIZE = 3_758_596

_EFFECTS: list[dict[str, Any]] = [
    {
        "id": "portrait-enhance",
        "name": "Portrait Enhance",
        "category": "portrait",
        "description": "Applies OpenCV denoising, restrained local contrast, and edge-aware sharpening.",
        "processingType": "advanced",
        "requires": "opencv",
    },
    {
        "id": "skin-smooth",
        "name": "Skin Smooth",
        "category": "portrait",
        "description": "Softens detected facial skin while masking out the eyes and mouth; never blurs the full image.",
        "processingType": "advanced",
        "requires": "landmark-mask",
    },
    {
        "id": "face-lighting",
        "name": "Face Lighting",
        "category": "portrait",
        "description": "Lifts facial shadows inside a landmark-derived face mask without changing face geometry.",
        "processingType": "advanced",
        "requires": "landmarks",
    },
]
EFFECTS = {effect["id"]: effect for effect in _EFFECTS}


class NoFaceDetectedError(Exception):
    """Raised when a face-dependent effect has no face region to process."""


def _opencv_unavailable_reason() -> str | None:
    if cv2 is None:
        if _CV2_IMPORT_ERROR:
            return (
                "OpenCV could not be loaded "
                f"({_CV2_IMPORT_ERROR.__class__.__name__}). Install the optional vision dependencies."
            )
        return "This capability requires the optional OpenCV dependency."
    return None


def _face_detection_unavailable_reason() -> str | None:
    return _landmarker_unavailable_reason()


def _face_detector_unavailable_reason() -> str | None:
    reason = _opencv_unavailable_reason()
    if reason:
        return reason
    return _landmarker_unavailable_reason()


def _landmarks_available() -> bool:
    return _landmarker_unavailable_reason() is None


def _face_landmarker_model_path() -> Path:
    configured_path = os.getenv("MEDIAPIPE_FACE_LANDMARKER_MODEL")
    if configured_path:
        return Path(configured_path).expanduser()
    return Path(__file__).resolve().parents[2] / "models" / "face_landmarker.task"


def _landmarker_unavailable_reason() -> str | None:
    if mp is None or mp_python is None or mp_vision is None:
        if _MEDIAPIPE_IMPORT_ERROR:
            return (
                "MediaPipe Tasks could not be loaded "
                f"({_MEDIAPIPE_IMPORT_ERROR.__class__.__name__}). "
                "Install it with `python -m pip install -e \".[vision]\"` in a clean virtual environment."
            )
        return (
            "Face Landmarker requires the optional MediaPipe Tasks dependency. "
            "Install it with `python -m pip install -e \".[vision]\"` in a clean virtual environment."
        )

    model_path = _face_landmarker_model_path()
    try:
        if not model_path.is_file():
            return (
                "Face Landmarker model is missing. "
                "Run `python scripts/download_face_landmarker.py` or set "
                "MEDIAPIPE_FACE_LANDMARKER_MODEL to a verified model path."
            )
        if model_path.stat().st_size != FACE_LANDMARKER_MODEL_SIZE:
            return (
                "Face Landmarker model has an unexpected size. "
                "Reinstall it with `python scripts/download_face_landmarker.py`."
            )
        digest = hashlib.sha256()
        with model_path.open("rb") as model_file:
            for chunk in iter(lambda: model_file.read(64 * 1024), b""):
                digest.update(chunk)
    except OSError:
        return (
            "Face Landmarker model cannot be read. "
            "Check its permissions or reinstall it with `python scripts/download_face_landmarker.py`."
        )
    if digest.hexdigest() != FACE_LANDMARKER_MODEL_SHA256:
        return (
            "Face Landmarker model failed SHA-256 verification. "
            "Reinstall it with `python scripts/download_face_landmarker.py`."
        )
    return None


def _effect_unavailable_reason(effect_id: str) -> str | None:
    effect = EFFECTS[effect_id]
    if effect["requires"] == "opencv":
        reason = _opencv_unavailable_reason()
        if reason:
            return reason
    if effect["requires"] == "landmark-mask":
        reason = _face_detector_unavailable_reason()
        if reason:
            return reason
    if effect["requires"] == "landmarks":
        reason = _opencv_unavailable_reason()
        if reason:
            return reason
    if effect["requires"] == "landmarks" and not _landmarks_available():
        return _landmarker_unavailable_reason()
    return None


def get_capabilities() -> dict[str, Any]:
    detection_reason = _face_detection_unavailable_reason()
    landmarks_available = detection_reason is None
    portrait_reason = _opencv_unavailable_reason()
    face_lighting_available = portrait_reason is None and landmarks_available
    skin_reason = detection_reason
    if cv2 is None:
        skin_reason = portrait_reason
    return {
        "capturedImageProcessing": {"available": True},
        "enhancement": {
            "available": portrait_reason is None,
            **({"unavailableReason": portrait_reason} if portrait_reason else {}),
        },
        "portraitEnhance": {
            "available": portrait_reason is None,
            **({"unavailableReason": portrait_reason} if portrait_reason else {}),
        },
        "skinSmooth": {
            "available": skin_reason is None,
            **({"unavailableReason": skin_reason} if skin_reason else {}),
        },
        "faceLighting": {
            "available": face_lighting_available,
            **(
                {
                    "unavailableReason": (
                        portrait_reason
                        or detection_reason
                        or "Face Lighting requires OpenCV and MediaPipe Face Landmarker."
                    )
                }
                if not face_lighting_available
                else {}
            ),
        },
        "faceDetection": {
            "available": detection_reason is None,
            **({"unavailableReason": detection_reason} if detection_reason else {}),
        },
        "faceLandmarks": {
            "available": landmarks_available,
            **(
                {"unavailableReason": detection_reason}
                if not landmarks_available
                else {}
            ),
        },
    }


def _catalog_item(effect: dict[str, Any]) -> dict[str, Any]:
    item = {key: value for key, value in effect.items() if key != "requires"}
    reason = _effect_unavailable_reason(effect["id"])
    item["available"] = reason is None
    if reason:
        item["unavailableReason"] = reason
    return item


def get_effect_catalog() -> list[dict[str, Any]]:
    return [_catalog_item(effect) for effect in _EFFECTS]


def get_effect(effect_id: str) -> dict[str, Any] | None:
    effect = EFFECTS.get(effect_id)
    return _catalog_item(effect) if effect else None


def _create_face_landmarker() -> Any:
    assert mp_python is not None and mp_vision is not None
    options = mp_vision.FaceLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(_face_landmarker_model_path())),
        num_faces=8,
    )
    return mp_vision.FaceLandmarker.create_from_options(options)


def _landmark_meshes(image: Image.Image, detector_factory: Any = None) -> list[Any]:
    if detector_factory is None:
        reason = _landmarker_unavailable_reason()
        if reason:
            raise RuntimeError(reason)
        detector_factory = _create_face_landmarker
    assert mp is not None
    rgb = np.ascontiguousarray(np.asarray(image.convert("RGB")))
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    with detector_factory() as landmarker:
        results = landmarker.detect(mp_image)
    return list(results.face_landmarks or [])


def _landmark_pixels(face: Any, width: int, height: int) -> np.ndarray:
    points = np.asarray(
        [
            (
                np.clip(float(point.x), 0.0, 1.0) * max(width - 1, 0),
                np.clip(float(point.y), 0.0, 1.0) * max(height - 1, 0),
            )
            for point in face
            if np.isfinite(float(point.x)) and np.isfinite(float(point.y))
        ],
        dtype=np.int32,
    )
    return points.reshape((-1, 2))


def _face_mask(image: Image.Image, faces: list[Any]) -> np.ndarray:
    assert cv2 is not None
    width, height = image.size
    mask = np.zeros((height, width), dtype=np.uint8)
    for face in faces:
        points = _landmark_pixels(face, width, height)
        if len(points) < 3:
            continue
        hull = cv2.convexHull(points)
        cv2.fillConvexPoly(mask, hull, 255)
    if not np.any(mask):
        return mask.astype(np.float32)
    sigma = max(1.0, min(width, height) * 0.008)
    return cv2.GaussianBlur(mask, (0, 0), sigmaX=sigma).astype(np.float32) / 255.0


_EYE_AND_MOUTH_LANDMARKS = (
    (33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246),
    (362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398),
    (61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146),
)


def _skin_mask(image: Image.Image, faces: list[Any]) -> np.ndarray:
    assert cv2 is not None
    mask = _face_mask(image, faces)
    height, width = mask.shape
    for face in faces:
        points = _landmark_pixels(face, width, height)
        for indices in _EYE_AND_MOUTH_LANDMARKS:
            if len(points) <= max(indices):
                continue
            polygon = points[list(indices)]
            cv2.fillPoly(mask, [polygon], 0)
    return mask


def _portrait_enhance(image: Image.Image) -> Image.Image:
    reason = _opencv_unavailable_reason()
    if reason:
        raise RuntimeError(reason)
    assert cv2 is not None
    rgb = np.asarray(image)
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
    luminance, chroma_a, chroma_b = cv2.split(lab)
    height, width = luminance.shape
    scale = min(1.0, 1600.0 / max(width, height))
    sample = cv2.resize(luminance, None, fx=scale, fy=scale) if scale < 1.0 else luminance
    denoised = cv2.fastNlMeansDenoising(sample, None, h=3, templateWindowSize=7, searchWindowSize=15)
    if scale < 1.0:
        denoised = cv2.resize(denoised, (width, height), interpolation=cv2.INTER_CUBIC)
    contrast = cv2.createCLAHE(clipLimit=1.35, tileGridSize=(8, 8)).apply(denoised)
    softened = cv2.GaussianBlur(contrast, (0, 0), sigmaX=0.8)
    sharpened = cv2.addWeighted(contrast, 1.12, softened, -0.12, 0)
    return Image.fromarray(cv2.cvtColor(cv2.merge((sharpened, chroma_a, chroma_b)), cv2.COLOR_LAB2RGB))


def _skin_smooth(image: Image.Image) -> Image.Image:
    reason = _face_detector_unavailable_reason()
    if reason:
        raise RuntimeError(reason)
    assert cv2 is not None
    rgb = np.asarray(image)
    height, width = rgb.shape[:2]
    faces = _landmark_meshes(image)
    if not faces:
        raise NoFaceDetectedError("No face was detected; Skin Smooth was not applied.")

    mask = _skin_mask(image, faces)
    if not np.any(mask):
        raise NoFaceDetectedError("No usable face mask was generated; Skin Smooth was not applied.")
    scale = min(1.0, 768.0 / max(width, height))
    sample = cv2.resize(rgb, None, fx=scale, fy=scale) if scale < 1.0 else rgb
    softened = cv2.bilateralFilter(sample, d=7, sigmaColor=38, sigmaSpace=38)
    if scale < 1.0:
        softened = cv2.resize(softened, (width, height), interpolation=cv2.INTER_LINEAR)
    alpha = (mask * 0.3)[:, :, None]
    result = rgb.astype(np.float32) * (1.0 - alpha) + softened.astype(np.float32) * alpha
    return Image.fromarray(np.uint8(np.clip(result, 0, 255)))


def _face_lighting(image: Image.Image) -> Image.Image:
    if cv2 is None or not _landmarks_available():
        raise RuntimeError(
            _opencv_unavailable_reason()
            or _landmarker_unavailable_reason()
            or "Face Lighting requires OpenCV and MediaPipe Face Landmarker."
        )
    meshes = _landmark_meshes(image)
    if not meshes:
        raise NoFaceDetectedError("No face landmarks were detected; Face Lighting was not applied.")

    rgb = np.asarray(image)
    mask = _face_mask(image, meshes)
    if not np.any(mask):
        raise NoFaceDetectedError("No usable face mask was generated; Face Lighting was not applied.")
    mask = mask[:, :, None]

    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
    luminance, chroma_a, chroma_b = cv2.split(lab)
    source = luminance.astype(np.float32)
    lifted = source + (255.0 - source) * 0.12
    adjusted = np.uint8(np.clip(source * (1.0 - mask[:, :, 0]) + lifted * mask[:, :, 0], 0, 255))
    return Image.fromarray(cv2.cvtColor(cv2.merge((adjusted, chroma_a, chroma_b)), cv2.COLOR_LAB2RGB))


def process_image(image: Image.Image, effect_id: str, intensity: float = 1.0) -> Image.Image:
    processors = {
        "portrait-enhance": _portrait_enhance,
        "skin-smooth": _skin_smooth,
        "face-lighting": _face_lighting,
    }
    processor = processors.get(effect_id)
    if processor is None:
        raise ValueError("Unknown processing effect")
    if intensity == 0:
        return image.copy()
    return Image.blend(image, processor(image), intensity)


def enhance_image(image: Image.Image) -> Image.Image:
    """Use the same OpenCV portrait enhancement as the registered advanced effect."""
    return _portrait_enhance(image)


def detect_faces(image: Image.Image) -> dict[str, Any]:
    meshes = _landmark_meshes(image)
    width, height = image.size
    boxes = []
    landmarks = []
    for face_id, face in enumerate(meshes):
        points = [
            {
                "x": round(float(point.x), 6),
                "y": round(float(point.y), 6),
                "z": round(float(point.z), 6),
            }
            for point in face
        ]
        pixel_points = _landmark_pixels(face, width, height)
        if len(pixel_points) < 3:
            continue
        left, top = pixel_points.min(axis=0)
        right, bottom = pixel_points.max(axis=0)
        boxes.append((face_id, int(left), int(top), int(right - left + 1), int(bottom - top + 1)))
        landmarks.append({"faceId": face_id, "coordinateSpace": "normalized", "points": points})
    return {
        "faces": [
            {
                "faceId": face_id,
                "boundingBox": {"x": x, "y": y, "width": box_width, "height": box_height},
            }
            for face_id, x, y, box_width, box_height in boxes
        ],
        "faceDetection": {"status": "available", "detector": "mediapipe-face-landmarker"},
        "landmarks": {"status": "available", "faces": landmarks},
    }
