import io
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
import numpy as np
from PIL import Image
from starlette.formparsers import MultiPartParser

from photobooth_effects import processing
from photobooth_effects.app import MAX_UPLOAD_BYTES, app


class PhotoboothEffectsApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    @staticmethod
    def png_bytes(size=(96, 72)):
        image = Image.new("RGB", size)
        pixels = image.load()
        for y in range(size[1]):
            for x in range(size[0]):
                pixels[x, y] = (x * 255 // max(size[0] - 1, 1), y * 255 // max(size[1] - 1, 1), (x + y) % 256)
        output = io.BytesIO()
        image.save(output, format="PNG")
        return output.getvalue()

    def test_health_reports_optional_vision_capabilities(self):
        response = self.client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["status"], "ok")
        self.assertIn("faceDetection", payload["capabilities"])
        self.assertIn("faceLandmarks", payload["capabilities"])
        self.assertIn("faceLighting", payload["capabilities"])
        self.assertIsInstance(payload["capabilities"]["faceLandmarks"]["available"], bool)

    def test_effect_catalog_contains_only_the_three_registered_advanced_effects(self):
        response = self.client.get("/api/effects")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        effects = payload["effects"] + payload["unavailableEffects"]
        ids = [effect["id"] for effect in effects]
        self.assertCountEqual(ids, ["portrait-enhance", "skin-smooth", "face-lighting"])
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(all(effect["processingType"] == "advanced" for effect in effects))
        self.assertTrue(all(isinstance(effect["available"], bool) for effect in effects))
        self.assertTrue(all(effect["available"] for effect in payload["effects"]))
        self.assertTrue(all(not effect["available"] for effect in payload["unavailableEffects"]))

    def test_process_returns_a_decodable_image_for_a_supported_effect(self):
        catalog = self.client.get("/api/effects").json()
        portrait = next(effect for effect in catalog["effects"] + catalog["unavailableEffects"] if effect["id"] == "portrait-enhance")
        response = self.client.post(
            "/api/effects/process",
            files={"image": ("capture.png", self.png_bytes(), "image/png")},
            data={"effect_id": "portrait-enhance"},
        )

        if not portrait["available"]:
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()["error"]["code"], "DEPENDENCY_UNAVAILABLE")
            return

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.headers["content-type"], "image/jpeg")
        with Image.open(io.BytesIO(response.content)) as output:
            self.assertEqual(output.format, "JPEG")
            self.assertEqual(output.size, (96, 72))

    def test_intensity_blends_effect_and_zero_intensity_preserves_capture(self):
        source = self.png_bytes()
        responses = {}
        catalog = self.client.get("/api/effects").json()
        portrait = next(effect for effect in catalog["effects"] + catalog["unavailableEffects"] if effect["id"] == "portrait-enhance")
        if not portrait["available"]:
            self.skipTest("OpenCV is optional")
        for intensity in ("0", "0.5", "1"):
            responses[intensity] = self.client.post(
                "/api/effects/process",
                files={"image": ("capture.png", source, "image/png")},
                data={"effect_id": "portrait-enhance", "intensity": intensity},
            )
            self.assertEqual(responses[intensity].status_code, 200, responses[intensity].text)
            self.assertEqual(responses[intensity].headers["x-effect-intensity"], intensity)

        with Image.open(io.BytesIO(source)) as input_image:
            original = np.asarray(input_image.convert("RGB"), dtype=np.int16)
        results = {
            intensity: np.asarray(Image.open(io.BytesIO(response.content)), dtype=np.int16)
            for intensity, response in responses.items()
        }
        source_distance = np.abs(results["0"] - original).mean()
        half_distance = np.abs(results["0.5"] - original).mean()
        full_distance = np.abs(results["1"] - original).mean()
        self.assertLess(source_distance, 5)
        self.assertGreater(half_distance, source_distance)
        self.assertLess(half_distance, full_distance)

    def test_intensity_rejects_non_finite_and_out_of_range_values(self):
        for intensity in ("nan", "inf", "1e309", "-0.1", "1.1"):
            with self.subTest(intensity=intensity):
                response = self.client.post(
                    "/api/effects/process",
                    files={"image": ("capture.png", self.png_bytes(), "image/png")},
                    data={"effect_id": "portrait-enhance", "intensity": intensity},
                )
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json()["error"]["code"], "INVALID_INTENSITY")

    def test_process_rejects_an_effect_that_is_not_available(self):
        response = self.client.post(
            "/api/effects/process",
            files={"image": ("capture.png", self.png_bytes(), "image/png")},
            data={"effect_id": "unknown-effect"},
        )

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["code"], "UNKNOWN_EFFECT")

    def test_skin_smooth_never_falls_back_to_full_image_blur(self):
        source = io.BytesIO()
        Image.new("RGB", (96, 72), (0, 0, 0)).save(source, format="PNG")
        catalog = self.client.get("/api/effects").json()
        skin = next(effect for effect in catalog["effects"] + catalog["unavailableEffects"] if effect["id"] == "skin-smooth")
        response = self.client.post(
            "/api/effects/process",
            files={"image": ("capture.png", source.getvalue(), "image/png")},
            data={"effect_id": "skin-smooth"},
        )

        if not skin["available"]:
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()["error"]["code"], "DEPENDENCY_UNAVAILABLE")
        else:
            self.assertEqual(response.status_code, 422)
            self.assertEqual(response.json()["error"]["code"], "NO_FACE_DETECTED")

    def test_face_lighting_requires_its_reported_optional_capability(self):
        catalog = self.client.get("/api/effects").json()
        lighting = next(effect for effect in catalog["effects"] + catalog["unavailableEffects"] if effect["id"] == "face-lighting")
        if lighting["available"]:
            return

        response = self.client.post(
            "/api/effects/process",
            files={"image": ("capture.png", self.png_bytes(), "image/png")},
            data={"effect_id": "face-lighting"},
        )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["error"]["code"], "DEPENDENCY_UNAVAILABLE")

    def test_process_rejects_payload_that_is_not_an_image(self):
        response = self.client.post(
            "/api/effects/enhance",
            files={"image": ("capture.png", b"not an image", "image/png")},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"]["code"], "INVALID_IMAGE")

    def test_declared_mime_type_must_match_decoded_format(self):
        response = self.client.post(
            "/api/effects/enhance",
            files={"image": ("capture.png", self.png_bytes(), "image/jpeg")},
        )

        self.assertEqual(response.status_code, 415)
        self.assertEqual(response.json()["error"]["code"], "UNSUPPORTED_IMAGE_FORMAT")

    def test_enhance_returns_processed_image(self):
        response = self.client.post(
            "/api/effects/enhance",
            files={"image": ("capture.png", self.png_bytes(), "image/png")},
        )

        capabilities = self.client.get("/api/health").json()["capabilities"]
        if not capabilities["enhancement"]["available"]:
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()["error"]["code"], "DEPENDENCY_UNAVAILABLE")
            return

        self.assertEqual(response.status_code, 200, response.text)
        with Image.open(io.BytesIO(response.content)) as output:
            self.assertEqual(output.size, (96, 72))

    def test_face_detection_reports_landmark_support_explicitly(self):
        response = self.client.post(
            "/api/effects/face-detection",
            files={"image": ("capture.png", self.png_bytes(), "image/png")},
        )
        capabilities = self.client.get("/api/health").json()["capabilities"]

        if not capabilities["faceDetection"]["available"]:
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()["error"]["code"], "DEPENDENCY_UNAVAILABLE")
            return

        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertIn("faces", payload)
        if not capabilities["faceLandmarks"]["available"]:
            self.assertEqual(payload["landmarks"]["status"], "unavailable")
            self.assertIn("code", payload["landmarks"])

    def test_face_landmarker_capability_requires_tasks_and_a_verified_model(self):
        with (
            patch.object(processing, "mp", None),
            patch.object(processing, "mp_python", None),
            patch.object(processing, "mp_vision", None),
        ):
            missing_tasks = processing.get_capabilities()["faceLandmarks"]

        self.assertFalse(missing_tasks["available"])
        self.assertIn(".[vision]", missing_tasks["unavailableReason"])

        with (
            patch.object(processing, "mp", None),
            patch.object(processing, "mp_python", None),
            patch.object(processing, "mp_vision", None),
            patch.object(processing, "_MEDIAPIPE_IMPORT_ERROR", ImportError("missing native runtime")),
        ):
            import_failure = processing.get_capabilities()["faceLandmarks"]

        self.assertFalse(import_failure["available"])
        self.assertIn("could not be loaded (ImportError)", import_failure["unavailableReason"])

        with (
            patch.object(processing, "mp", object()),
            patch.object(processing, "mp_python", object(), create=True),
            patch.object(processing, "mp_vision", object(), create=True),
            patch.object(
                processing,
                "_face_landmarker_model_path",
                return_value=Path("models/face_landmarker.task"),
            ),
        ):
            missing_model = processing.get_capabilities()["faceLandmarks"]

        self.assertFalse(missing_model["available"])
        self.assertIn("download_face_landmarker.py", missing_model["unavailableReason"])

    def test_skin_smooth_stays_unavailable_without_landmark_face_mask(self):
        with (
            patch.object(processing, "_opencv_unavailable_reason", return_value=None),
            patch.object(processing, "_landmarker_unavailable_reason", return_value="model missing"),
        ):
            skin_smooth = processing.get_effect("skin-smooth")
            face_lighting = processing.get_effect("face-lighting")

        self.assertFalse(skin_smooth["available"])
        self.assertIn("model missing", skin_smooth["unavailableReason"])
        self.assertFalse(face_lighting["available"])
        self.assertIn("model missing", face_lighting["unavailableReason"])

    def test_face_detection_serializes_tasks_landmarks_when_available(self):
        class FakeLandmarker:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            def detect(self, _image):
                return SimpleNamespace(
                    face_landmarks=[
                        [
                            SimpleNamespace(x=0.25, y=0.2, z=-0.1),
                            SimpleNamespace(x=0.75, y=0.3, z=0.0),
                            SimpleNamespace(x=0.5, y=0.8, z=0.1),
                        ]
                    ]
                )

        fake_mp = SimpleNamespace(
            Image=lambda **_: object(),
            ImageFormat=SimpleNamespace(SRGB="srgb"),
        )
        with (
            patch.object(processing, "mp", fake_mp),
            patch.object(processing, "_landmarker_unavailable_reason", return_value=None),
            patch.object(processing, "_create_face_landmarker", return_value=FakeLandmarker()),
        ):
            response = self.client.post(
                "/api/effects/face-detection",
                files={"image": ("capture.png", self.png_bytes(), "image/png")},
            )

        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertEqual(payload["faceDetection"]["detector"], "mediapipe-face-landmarker")
        self.assertEqual(payload["landmarks"]["status"], "available")
        self.assertEqual(
            payload["landmarks"]["faces"][0]["points"][0],
            {"x": 0.25, "y": 0.2, "z": -0.1},
        )
        self.assertEqual(
            payload["faces"][0]["boundingBox"],
            {"x": 23, "y": 14, "width": 49, "height": 43},
        )

    def test_rejects_images_over_the_pixel_limit(self):
        output = io.BytesIO()
        Image.new("RGB", (4100, 4100), (12, 24, 36)).save(output, format="PNG")

        response = self.client.post(
            "/api/effects/enhance",
            files={"image": ("large.png", output.getvalue(), "image/png")},
        )

        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.json()["error"]["code"], "IMAGE_DIMENSIONS_TOO_LARGE")

    def test_rejects_request_bodies_over_the_upload_limit(self):
        response = self.client.post(
            "/api/effects/enhance",
            content=b"x" * (10 * 1024 * 1024 + 1),
            headers={"Content-Type": "application/octet-stream"},
        )

        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.json()["error"]["code"], "PAYLOAD_TOO_LARGE")

    def test_multipart_spooling_is_bounded_to_memory_upload_limit(self):
        self.assertEqual(MultiPartParser.spool_max_size, MAX_UPLOAD_BYTES)

    def test_openapi_documents_image_fields_and_raw_jpeg_response(self):
        document = self.client.get("/openapi.json").json()
        process = document["paths"]["/api/effects/process"]["post"]
        request_schema = process["requestBody"]["content"]["multipart/form-data"]["schema"]
        if "$ref" in request_schema:
            name = request_schema["$ref"].rsplit("/", 1)[-1]
            request_schema = document["components"]["schemas"][name]

        self.assertTrue({"image", "effect_id", "intensity"}.issubset(request_schema["properties"]))
        self.assertIn("image/jpeg", process["responses"]["200"]["content"])
        self.assertIn(
            "image",
            document["components"]["schemas"][
                document["paths"]["/api/effects/enhance"]["post"]["requestBody"]["content"][
                    "multipart/form-data"
                ]["schema"]["$ref"].rsplit("/", 1)[-1]
            ]["properties"],
        )

    def test_cors_is_limited_to_configured_frontend_origin(self):
        response = self.client.options(
            "/api/health",
            headers={
                "Origin": "https://untrusted.example",
                "Access-Control-Request-Method": "GET",
            },
        )

        self.assertNotIn("access-control-allow-origin", response.headers)

    def test_cors_allows_configured_frontend_origin(self):
        response = self.client.options(
            "/api/health",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "GET",
            },
        )

        self.assertEqual(response.headers["access-control-allow-origin"], "http://localhost:3000")


if __name__ == "__main__":
    unittest.main()

