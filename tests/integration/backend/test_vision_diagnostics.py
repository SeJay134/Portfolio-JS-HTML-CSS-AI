import base64
import pytest
from llm.app import create_app, LocalPortfolioService

PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII="
KEY = "test-only-local-api-key-0123456789"

class Service:
    def model_status(self):
        return {"chat_ready": True, "vision_ready": True, "private": "never"}
    def read_image(self, image):
        assert image == PNG
        return "Highlight Ultimate Test Plot"

@pytest.fixture
def client():
    return create_app({"TESTING": True, "RATELIMIT_ENABLED": False,
                       "REQUIRE_API_KEY": True, "LOCAL_API_KEY": KEY,
                       "TRUSTED_HOSTS": ["localhost"]}, Service()).test_client()

def test_status_and_vision_require_key(client):
    assert client.get("/models").status_code == 401
    assert client.post("/vision", json={"image": PNG}).status_code == 401

def test_status_and_vision(client):
    headers = {"X-Local-API-Key": KEY}
    assert client.get("/models", headers=headers).json == {"chat_ready": True, "vision_ready": True}
    assert client.post("/vision", headers=headers, json={"image": PNG}).json == {"text": "Highlight Ultimate Test Plot"}

@pytest.mark.parametrize("image", ["not base64", "", "YWJj", None])
def test_invalid_image(client, image):
    assert client.post("/vision", headers={"X-Local-API-Key": KEY}, json={"image": image}).status_code == 400

def test_vision_model_call_is_isolated():
    from unittest.mock import Mock
    service = LocalPortfolioService.__new__(LocalPortfolioService)
    service.vision_model = "qwen3.5:4b"
    service.client = Mock()
    service.client.chat.return_value = {"message": {"content": "123.45"}}
    assert service.read_image(PNG) == "123.45"
    params = service.client.chat.call_args.kwargs
    assert params["model"] == "qwen3.5:4b"
    assert params["think"] is False
    assert params["messages"][1]["images"] == [base64.b64decode(PNG)]
