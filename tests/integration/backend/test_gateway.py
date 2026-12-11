import threading
from unittest.mock import patch
import pytest
from werkzeug.test import Client
from werkzeug.wrappers import Response

from llm.gateway import create_gateway

CHAT_KEY = "chat-test-key-123456789012345678"
RETAIN_KEY = "retain-test-key-12345678901234567890"
CHAT = {"TESTING": True, "REQUIRE_API_KEY": True, "PUBLIC_ONLY_MODE": True,
        "LOCAL_API_KEY": CHAT_KEY, "TRUSTED_HOSTS": ["localhost", "test.ngrok-free.app"],
        "RATELIMIT_ENABLED": False}
RETAIN = {"TESTING": True, "RETAIN_API_KEY": RETAIN_KEY, "RATELIMIT_ENABLED": False}
CH = {"X-Local-API-Key": CHAT_KEY}
RH = {"X-Retain-Key": RETAIN_KEY}

class Chat:
    def ready(self): return True
    def answer(self, message): return {"reply": "Chat OK", "sources": []}

def client(service=None):
    return Client(create_gateway(CHAT, RETAIN, service or Chat()), Response)

def test_shared_paths_and_separate_keys():
    c = client()
    base = "https://test.ngrok-free.app"
    assert c.get("/ready", headers=CH, base_url=base).json == {"status": "ready"}
    assert c.post("/chat", headers=CH, json={"message":"test"}, base_url=base).json["reply"] == "Chat OK"
    with patch("llm.retain_server.ready", return_value=True):
        assert c.get("/retain/ready", headers=RH, base_url=base).json == {"ready": True}
        assert c.get("/retain/ready", headers=CH, base_url=base).status_code == 401
    assert c.get("/ready", headers=RH, base_url=base).status_code == 401
    assert c.get("/retain/ready", base_url=base).status_code == 401
    assert c.get("/retain/ready", headers=RH, base_url="https://untrusted.example").status_code == 400
    assert c.post("/extract", headers=RH, json={}).status_code == 404

def test_gateway_rejects_insecure_configuration():
    with pytest.raises(RuntimeError):
        create_gateway({**CHAT, "PUBLIC_ONLY_MODE": False}, RETAIN, Chat())
    with pytest.raises(RuntimeError):
        create_gateway(CHAT, {**RETAIN, "RETAIN_API_KEY": ""}, Chat())
    same = "x"*40
    with pytest.raises(RuntimeError):
        create_gateway({**CHAT, "LOCAL_API_KEY":same}, {**RETAIN, "RETAIN_API_KEY":same}, Chat())

def test_generation_gate_is_shared_between_apps():
    entered, release = threading.Event(), threading.Event()
    class BlockingChat(Chat):
        def answer(self, message):
            entered.set()
            assert release.wait(5)
            return super().answer(message)
    app = create_gateway(CHAT, RETAIN, BlockingChat())
    statuses = []
    def chat():
        c = Client(app, Response)
        statuses.append(c.post("/chat", headers=CH, json={"message":"test"}).status_code)
    thread=threading.Thread(target=chat)
    thread.start()
    try:
        assert entered.wait(3)
        c=Client(app,Response)
        with patch("llm.retain_server.extract") as extraction:
            response=c.post("/retain/extract",headers=RH,json={"zone":"title","image":"YWJj"})
            assert response.status_code==429
            extraction.assert_not_called()
    finally:
        release.set()
        thread.join(5)
    assert statuses==[200]
