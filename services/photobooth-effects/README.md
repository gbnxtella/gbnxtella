# Photobooth Effects Service

An isolated FastAPI service for captured photographs only. The browser remains responsible for camera initialization, live preview, and real-time effects. This service does not accept video or camera-frame streams and does not persist uploaded images to temporary files or disk.

## Run

Python 3.13 is supported. From this directory:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e .
uvicorn photobooth_effects.app:app --app-dir src --host 127.0.0.1 --port 8000
```

Install optional computer-vision features when wanted. MediaPipe supplies the OpenCV contrib binding; do not install another OpenCV wheel variant in the same environment:

```powershell
python -m pip install -e ".[vision]"
python scripts\download_face_landmarker.py
```

The model download is an explicit setup step, never performed while handling an image. The script pins the Face Landmarker model revision and verifies its size and SHA-256 before placing it in the ignored `models\` directory. The Google-documented model bundle is distributed under Apache-2.0; its model card and provenance are linked below. Set `MEDIAPIPE_FACE_LANDMARKER_MODEL` to another copy of that pinned model if needed. The service rechecks the pinned checksum before reporting the Tasks capability as available.

OpenCV enables the enhancement endpoint and `portrait-enhance`. Face detection, landmarks, `skin-smooth`, and `face-lighting` are unavailable until both MediaPipe Tasks and the verified model are present; the face effects also require OpenCV. `skin-smooth` and `face-lighting` use a mask derived from actual Face Landmarker mesh points, never a face-box or whole-image blur fallback. Health and catalog responses include actionable reasons when these dependencies are missing.

## Configuration

- `CORS_ORIGINS`: comma-separated explicit frontend origins. Defaults to `http://localhost:3000,http://127.0.0.1:3000`; `*` is rejected.
- `MAX_UPLOAD_BYTES`: maximum complete request body, including multipart overhead; defaults to 10 MiB.
- `MAX_IMAGE_PIXELS`: decoded-image pixel ceiling; defaults to 16 million.
- `MEDIAPIPE_FACE_LANDMARKER_MODEL`: optional path to the verified `face_landmarker.task` file. Defaults to `models\face_landmarker.task`.

## HTTP contract

All image requests use `multipart/form-data` with the field name `image`. Accepted formats are JPEG, PNG, and WebP; decoded content must match the declared image MIME type. Requests exceeding the body or pixel limit and malformed/unsupported images are rejected. Processed images are raw `image/jpeg` responses with `Cache-Control: no-store`. Multipart uploads are bounded in memory, never roll over to temporary files, are closed after processing, and are never written to disk. Request bodies and image bytes are not logged.

### `POST /api/effects/process`

Required fields: `image` (file), `effect_id` (string). Optional `intensity` is a finite number in the inclusive `0..1` range and defaults to `1`; invalid/non-finite values return `422 INVALID_INTENSITY`. Intensity blends the original capture with the selected effect (0 preserves the original, 1 applies the full effect). Only these registered IDs are accepted:

- `portrait-enhance` — OpenCV denoising, restrained local contrast, and sharpening; requires OpenCV.
- `skin-smooth` — face-region softening with mesh-derived masks preserving the eyes and mouth; requires OpenCV, MediaPipe Tasks, and the verified model. Returns `422 NO_FACE_DETECTED` if no face mask is produced.
- `face-lighting` — gentle shadow lift within a mesh-derived face mask; requires OpenCV, MediaPipe Tasks, and the verified model.

Example:

```javascript
const form = new FormData();
form.append("image", capturedBlob, "capture.jpg");
form.append("effect_id", "portrait-enhance");
form.append("intensity", "0.8");
const response = await fetch("http://127.0.0.1:8000/api/effects/process", {
  method: "POST",
  body: form,
});
if (!response.ok) {
  const { error } = await response.json();
  throw new Error(`${error.code}: ${error.message}`);
}
const processedBlob = await response.blob(); // final image/jpeg; do not reapply the browser effect
```

### `POST /api/effects/enhance`

Required field: `image` (file). Runs the same OpenCV denoise/contrast/sharpen pipeline as `portrait-enhance` and returns JPEG bytes. This route is an alternate integration entry point, not a second filter; it returns `503 DEPENDENCY_UNAVAILABLE` when OpenCV is missing.

### `POST /api/effects/face-detection`

Required field: `image` (file). Returns JSON face boxes and landmarks from the Tasks Face Landmarker. Box coordinates are pixels relative to the uploaded image; landmark x/y coordinates are normalized and include z values. If the Tasks dependency or verified model is unavailable, the endpoint returns `503 DEPENDENCY_UNAVAILABLE` with an actionable reason.

### `GET /api/effects`

Returns `{ "effects": [...], "unavailableEffects": [...] }`. `effects` contains only available entries; entries unavailable due to optional packages or the verified model appear in `unavailableEffects` with an `unavailableReason`. The registry contains only the three IDs listed above.

### `GET /api/health`

Returns `{ "status": "ok", "capabilities": { ... } }`. Service health is independent of optional CV capability availability.

### Errors

JSON errors use `{ "error": { "code": "...", "message": "..." } }`. Expected statuses: `400` invalid image/request, `413` body or image dimensions too large, `415` unsupported/mismatched image format, `422` invalid fields/effect/no detected face, and `503` missing optional processing dependency. Unexpected failures return generic `500 PROCESSING_FAILED`; internal exception details are logged server-side only.

## Tests

Install the test dependency extra, then run:

```powershell
python -m pip install -e ".[test]"
python -m unittest discover -s tests -v
```

Focused tests cover the route and multipart contract, effect registry, image decoding and encoding, intensity handling, Tasks/model capability gating, mocked landmark output, installer checksum handling, size limits, and CORS. Tests do not require MediaPipe, the model asset, or a webcam.

## Face Landmarker model provenance

- Official MediaPipe Face Landmarker task docs (Python API, model bundle, and image mode): <https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker>
- Official Python setup docs list Windows x86_64 and Python 3.13 as supported: <https://developers.google.com/edge/mediapipe/solutions/setup_python>
- Google-documented model bundle and model card: <https://huggingface.co/litert-community/MediaPipe-FaceLandmarker>
- License: Apache-2.0, as stated by the model card and its bundled upstream Google model-card PDFs.
- Pinned repository revision: `cfb66f449dc5cb9f8dada3d52174d4cdae1c9ef1`
- Expected size: `3,758,596` bytes
- Expected SHA-256: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`
