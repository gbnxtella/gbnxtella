from __future__ import annotations

import hashlib
import os
import sys
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

MODEL_REVISION = "cfb66f449dc5cb9f8dada3d52174d4cdae1c9ef1"
MODEL_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"
MODEL_SIZE = 3_758_596
MODEL_URL = (
    "https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/"
    f"resolve/{MODEL_REVISION}/face_landmarker.task"
)
SERVICE_ROOT = Path(__file__).resolve().parents[1]
MODEL_DIRECTORY = SERVICE_ROOT / "models"


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as model_file:
        for chunk in iter(lambda: model_file.read(64 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_model() -> None:
    MODEL_DIRECTORY.mkdir(parents=True, exist_ok=True)
    if MODEL_DIRECTORY.resolve() != MODEL_DIRECTORY:
        raise ValueError("The models directory must not be a symlink or junction")
    destination = MODEL_DIRECTORY / "face_landmarker.task"
    if destination.is_file() and destination.stat().st_size == MODEL_SIZE:
        if _sha256_file(destination) == MODEL_SHA256:
            print(f"Verified Face Landmarker model already exists: {destination}")
            return

    partial_path = destination.with_name(destination.name + ".part")
    digest = hashlib.sha256()
    received = 0
    partial_created = False
    request = Request(MODEL_URL, headers={"User-Agent": "photobooth-effects-model-setup/1.0"})
    try:
        with urlopen(request, timeout=60) as response:
            with partial_path.open("xb") as output:
                partial_created = True
                while chunk := response.read(64 * 1024):
                    received += len(chunk)
                    if received > MODEL_SIZE:
                        raise ValueError("Downloaded model exceeds the expected size")
                    digest.update(chunk)
                    output.write(chunk)
        if received != MODEL_SIZE or digest.hexdigest() != MODEL_SHA256:
            raise ValueError("Downloaded model did not match the pinned size and SHA-256 checksum")
        os.replace(partial_path, destination)
        partial_created = False
    except Exception:
        if partial_created:
            partial_path.unlink(missing_ok=True)
        raise
    print(f"Downloaded and verified Face Landmarker model: {destination}")


def main() -> int:
    try:
        download_model()
    except (OSError, URLError, ValueError) as exc:
        print(f"Face Landmarker model setup failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
