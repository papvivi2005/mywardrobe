import base64
import binascii
import json
import os
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from threading import Lock
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

from PIL import Image
from rembg import new_session, remove


MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000
MAX_VIRTUAL_TRYON_BODY_BYTES = 70 * 1024 * 1024
MAX_VIRTUAL_TRYON_IMAGE_BYTES = 25 * 1024 * 1024
MODEL_NAME = "u2netp"
FASHN_API_URL = "https://api.fashn.ai/v1"
model_session = None
model_lock = Lock()


class FashnApiError(Exception):
    pass


def get_model_session():
    global model_session
    if model_session is None:
        with model_lock:
            if model_session is None:
                model_session = new_session(MODEL_NAME)
    return model_session


class AppHandler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == "/api/virtual-try-on":
            self.do_virtual_try_on()
            return
        if self.path != "/api/remove-background":
            self.send_error(404)
            return

        content_type = self.headers.get("Content-Type", "")
        if not content_type.startswith("image/"):
            self.send_json_error(415, "Upload an image file.")
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json_error(400, "Invalid image size.")
            return

        if content_length <= 0 or content_length > MAX_UPLOAD_BYTES:
            self.send_json_error(413, "Image must be smaller than 20 MB.")
            return

        image_bytes = self.rfile.read(content_length)
        try:
            with Image.open(BytesIO(image_bytes)) as image:
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    self.send_json_error(413, "Image resolution is too large.")
                    return
                image.verify()
            cutout = remove(image_bytes, session=get_model_session())
        except Exception as error:
            print(f"Background removal failed: {error}", flush=True)
            self.send_json_error(422, "Could not remove the background from this image.")
            return

        self.send_response(200)
        self.send_header("Content-Type", "image/png")
        self.send_header("Content-Length", str(len(cutout)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(cutout)

    def do_virtual_try_on(self):
        if not self.is_same_origin_request():
            self.send_json_error(403, "Virtual try-on requests must come from this app.")
            return

        api_key = os.environ.get("FASHN_API_KEY")
        if not api_key:
            self.send_json_error(503, "Configure FASHN_API_KEY on the app server to enable AI try-on.")
            return

        if self.headers.get("Content-Type", "").split(";", 1)[0].strip().lower() != "application/json":
            self.send_json_error(415, "Send the try-on images as JSON.")
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json_error(400, "Invalid try-on request size.")
            return
        if content_length <= 0 or content_length > MAX_VIRTUAL_TRYON_BODY_BYTES:
            self.send_json_error(413, "Try-on images exceed the request size limit.")
            return
        try:
            payload = json.loads(self.rfile.read(content_length))
            model_image = payload.get("modelImage")
            product_image = payload.get("productImage")
            self.validate_virtual_try_on_image(model_image)
            self.validate_virtual_try_on_image(product_image)
        except (json.JSONDecodeError, UnicodeDecodeError, AttributeError, TypeError, ValueError, binascii.Error) as error:
            self.send_json_error(400, str(error) or "Invalid try-on image data.")
            return

        try:
            result, credits_used = self.run_fashn_try_on(api_key, model_image, product_image)
        except FashnApiError as error:
            self.send_json_error(502, str(error))
            return
        self.send_json(200, {"image": result, "creditsUsed": credits_used})

    def is_same_origin_request(self):
        origin = self.headers.get("Origin")
        host = self.headers.get("Host")
        if not origin or not host:
            return False
        try:
            parsed_origin = urlsplit(origin)
        except ValueError:
            return False
        return parsed_origin.scheme in {"http", "https"} and parsed_origin.netloc.casefold() == host.casefold()

    @staticmethod
    def validate_virtual_try_on_image(data_uri):
        if not isinstance(data_uri, str):
            raise ValueError("Both a person photo and a garment image are required.")
        header, separator, encoded_image = data_uri.partition(",")
        if not separator or header not in {
            "data:image/jpeg;base64",
            "data:image/png;base64",
            "data:image/webp;base64",
        }:
            raise ValueError("Try-on inputs must be JPEG, PNG, or WebP images.")
        try:
            image_bytes = base64.b64decode(encoded_image, validate=True)
        except binascii.Error as error:
            raise ValueError("An image could not be decoded.") from error
        if not image_bytes or len(image_bytes) > MAX_VIRTUAL_TRYON_IMAGE_BYTES:
            raise ValueError("Each try-on image must be smaller than 25 MB.")
        try:
            with Image.open(BytesIO(image_bytes)) as image:
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise ValueError("Try-on image resolution is too large.")
                image.verify()
        except (Image.DecompressionBombError, OSError, ValueError) as error:
            if isinstance(error, ValueError) and str(error) == "Try-on image resolution is too large.":
                raise
            raise ValueError("An uploaded try-on image is invalid.") from error

    @staticmethod
    def fashn_request(api_key, path, payload=None):
        request_body = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(
            f"{FASHN_API_URL}{path}",
            data=request_body,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST" if payload is not None else "GET",
        )
        try:
            with urlopen(request, timeout=30) as response:
                response_payload = json.loads(response.read())
                credit_header = response.headers.get("x-fashn-credits-used")
        except HTTPError as error:
            try:
                error_payload = json.loads(error.read())
            except (json.JSONDecodeError, UnicodeDecodeError):
                error_payload = {}
            if not isinstance(error_payload, dict):
                error_payload = {}
            message = error_payload.get("message") or error_payload.get("error") or f"FASHN returned HTTP {error.code}."
            raise FashnApiError(str(message)[:300]) from error
        except (URLError, TimeoutError, OSError, json.JSONDecodeError, UnicodeDecodeError) as error:
            raise FashnApiError(f"Could not reach FASHN: {error}") from error
        if not isinstance(response_payload, dict):
            raise FashnApiError("FASHN returned an invalid response.")
        return response_payload, credit_header

    @classmethod
    def run_fashn_try_on(cls, api_key, model_image, product_image):
        prediction, credits_used = cls.fashn_request(api_key, "/run", {
            "model_name": "tryon-max",
            "inputs": {
                "model_image": model_image,
                "product_image": product_image,
                "generation_mode": "balanced",
                "resolution": "1k",
                "output_format": "jpeg",
                "return_base64": True,
            },
        })
        prediction_id = prediction.get("id")
        if not prediction_id:
            message = prediction.get("message") or prediction.get("error") or "FASHN did not create a prediction."
            raise FashnApiError(str(message)[:300])

        deadline = time.monotonic() + 180
        while time.monotonic() < deadline:
            status, status_credits = cls.fashn_request(
                api_key,
                f"/status/{quote(str(prediction_id), safe='')}",
            )
            credits_used = status_credits or credits_used
            if status.get("status") == "completed":
                output = status.get("output")
                if not isinstance(output, list) or not output or not isinstance(output[0], str):
                    raise FashnApiError("FASHN completed without returning an image.")
                if not output[0].startswith(("data:image/jpeg;base64,", "data:image/png;base64,")):
                    raise FashnApiError("FASHN returned an unexpected image format.")
                try:
                    credits_used = int(credits_used) if credits_used is not None else None
                except (TypeError, ValueError):
                    credits_used = None
                return output[0], credits_used
            if status.get("status") == "failed":
                error = status.get("error")
                message = error.get("message") if isinstance(error, dict) else error
                raise FashnApiError(str(message or "The FASHN try-on failed.")[:300])
            if status.get("status") not in {"starting", "in_queue", "processing"}:
                raise FashnApiError("FASHN returned an unknown prediction status.")
            time.sleep(3)
        raise FashnApiError("FASHN took too long to finish this try-on. Check the provider dashboard before retrying.")

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_json_error(self, status, message):
        self.send_json(status, {"error": message})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), AppHandler)
    print(f"Closet is running at http://localhost:{port}", flush=True)
    server.serve_forever()