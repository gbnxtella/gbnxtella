import hashlib
import io
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import download_face_landmarker


class FakeResponse:
    def __init__(self, content: bytes):
        self.content = io.BytesIO(content)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return None

    def read(self, size: int) -> bytes:
        return self.content.read(size)


class FaceLandmarkerSetupTests(unittest.TestCase):
    def setUp(self):
        self.payload = b"pinned model test bytes"
        self.model_directory = Path(__file__).resolve().parents[1] / "tests" / "unused-model-dir"
        self.output_streams = []

    def _open_partial_file(self, _path, mode):
        self.assertEqual(mode, "xb")
        stream = io.BytesIO()
        self.output_streams.append(stream)
        return stream

    def test_download_moves_asset_only_after_size_and_checksum_match(self):
        with (
            patch.object(download_face_landmarker, "MODEL_DIRECTORY", self.model_directory),
            patch.object(download_face_landmarker, "MODEL_SIZE", len(self.payload)),
            patch.object(download_face_landmarker, "MODEL_SHA256", hashlib.sha256(self.payload).hexdigest()),
            patch.object(download_face_landmarker.Path, "mkdir"),
            patch.object(download_face_landmarker.Path, "is_file", return_value=False),
            patch.object(
                download_face_landmarker.Path,
                "open",
                autospec=True,
                side_effect=self._open_partial_file,
            ),
            patch.object(download_face_landmarker, "urlopen", return_value=FakeResponse(self.payload)),
            patch.object(download_face_landmarker.os, "replace") as replace,
        ):
            download_face_landmarker.download_model()

        self.assertEqual(
            replace.call_args.args,
            (
                self.model_directory / "face_landmarker.task.part",
                self.model_directory / "face_landmarker.task",
            ),
        )

    def test_download_rejects_bad_checksum_and_removes_only_its_partial_file(self):
        with (
            patch.object(download_face_landmarker, "MODEL_DIRECTORY", self.model_directory),
            patch.object(download_face_landmarker, "MODEL_SIZE", len(self.payload)),
            patch.object(download_face_landmarker, "MODEL_SHA256", "0" * 64),
            patch.object(download_face_landmarker.Path, "mkdir"),
            patch.object(download_face_landmarker.Path, "is_file", return_value=False),
            patch.object(
                download_face_landmarker.Path,
                "open",
                autospec=True,
                side_effect=self._open_partial_file,
            ),
            patch.object(download_face_landmarker, "urlopen", return_value=FakeResponse(self.payload)),
            patch.object(download_face_landmarker.os, "replace") as replace,
            patch.object(download_face_landmarker.Path, "unlink") as unlink,
        ):
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                download_face_landmarker.download_model()

        replace.assert_not_called()
        unlink.assert_called_once_with(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
