import base64
import http.client
import json
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import patch

import server
from PIL import Image


class FakeResponse:
    def __init__(self, payload, headers=None):
        self.payload = json.dumps(payload).encode("utf-8")
        self.headers = headers or {}

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return self.payload


class VirtualTryOnTests(unittest.TestCase):
    def setUp(self):
        image_buffer = BytesIO()
        Image.new("RGB", (4, 4), (120, 80, 40)).save(image_buffer, format="PNG")
        encoded_image = base64.b64encode(image_buffer.getvalue()).decode("ascii")
        self.image_data = f"data:image/png;base64,{encoded_image}"

    def test_validates_base64_image_inputs(self):
        server.AppHandler.validate_virtual_try_on_image(self.image_data)
        with self.assertRaises(ValueError):
            server.AppHandler.validate_virtual_try_on_image("https://example.com/image.png")

    def test_runs_and_polls_fashn_then_returns_image_and_credits(self):
        output = "data:image/jpeg;base64,ZmFrZQ=="
        responses = [
            FakeResponse({"id": "prediction-1"}),
            FakeResponse({"status": "processing"}),
            FakeResponse({"status": "completed", "output": [output]}, {"x-fashn-credits-used": "2"}),
        ]
        with patch.object(server, "urlopen", side_effect=responses) as urlopen, patch.object(server.time, "sleep"):
            result, credits = server.AppHandler.run_fashn_try_on("test-token", self.image_data, self.image_data)

        self.assertEqual((result, credits), (output, 2))
        first_request = urlopen.call_args_list[0].args[0]
        request_payload = json.loads(first_request.data)
        self.assertEqual(request_payload["model_name"], "tryon-max")
        self.assertTrue(request_payload["inputs"]["return_base64"])
        self.assertEqual(urlopen.call_args_list[1].args[0].full_url, f"{server.FASHN_API_URL}/status/prediction-1")

    def test_rejects_cross_origin_try_on_request(self):
        request = SimpleNamespace(headers={"Origin": "https://evil.example", "Host": "localhost:8000"})
        self.assertFalse(server.AppHandler.is_same_origin_request(request))

    def test_api_route_rejects_cross_origin_and_reports_missing_key(self):
        http_server = ThreadingHTTPServer(("127.0.0.1", 0), server.AppHandler)
        thread = threading.Thread(target=http_server.serve_forever)
        thread.start()
        host, port = http_server.server_address
        try:
            with patch.dict(os.environ, {"FASHN_API_KEY": ""}):
                self.assertEqual(self.post_json(port, "https://evil.example")[0], 403)
                status, payload = self.post_json(port, f"http://{host}:{port}")
                self.assertEqual(status, 503)
                self.assertIn("FASHN_API_KEY", payload["error"])
        finally:
            http_server.shutdown()
            thread.join()
            http_server.server_close()

    @staticmethod
    def post_json(port, origin):
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        connection.request(
            "POST",
            "/api/virtual-try-on",
            body="{}",
            headers={"Content-Type": "application/json", "Origin": origin},
        )
        response = connection.getresponse()
        payload = json.loads(response.read())
        connection.close()
        return response.status, payload


if __name__ == "__main__":
    unittest.main()
