# Photo Booth vision models

These model assets are loaded by the browser for local-only Photo Booth effects.
Camera frames, landmarks, and masks are not sent to model hosts or application
servers.
The Apache-2.0 license text is included in `LICENSE-APACHE-2.0.txt`.

The browser runtime is `@mediapipe/tasks-vision` 1.2.3 (Apache-2.0). Its
WebAssembly files are loaded from the version-pinned jsDelivr package URL on
demand; no camera or model-result data is included in those requests.

| Asset | Purpose | License | Source revision | SHA-256 |
|---|---|---|---|---|
| `face_landmarker.task` | Face landmarks for face-attached effects | Apache-2.0 | `cfb66f449dc5cb9f8dada3d52174d4cdae1c9ef1` | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| `selfie_segmenter.tflite` | Person/background mask | Apache-2.0 | `051d3732aad8fd018433520029e00ade7463aaea` | `191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b` |

Model cards and source files:

- <https://huggingface.co/litert-community/MediaPipe-FaceLandmarker>
- <https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square>
- <https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker>
- <https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter>

