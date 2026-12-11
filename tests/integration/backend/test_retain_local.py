from werkzeug.test import Client
from werkzeug.wrappers import Response
from unittest.mock import patch
from llm.retain_local import make_local_app
from llm.retain_server import create_app

KEY="a"*64
BASE="http://127.0.0.1:8765"
def local_client():
    return Client(make_local_app(key=KEY,config={"TESTING":True,"RATELIMIT_ENABLED":False}),Response)

def test_local_ui_only_and_no_cross_origin():
    c=local_client()
    local={"REMOTE_ADDR":"127.0.0.1"}
    page=c.get("/",base_url=BASE,environ_overrides=local)
    assert page.status_code==200
    assert b"Retain Testing" in page.data
    assert "frame-ancestors 'none'" in page.headers["Content-Security-Policy"]
    assert c.get("/",base_url="http://external.example",environ_overrides=local).status_code==403
    assert c.get("/",base_url=BASE,headers={"Origin":"https://external.example"},environ_overrides=local).status_code==403
    assert c.get("/",base_url=BASE,environ_overrides={"REMOTE_ADDR":"192.0.2.1"}).status_code==403

def test_local_api_same_protected_routes():
    c=local_client();local={"REMOTE_ADDR":"127.0.0.1"}
    assert c.get("/ready",base_url=BASE,environ_overrides=local).status_code==401
    with patch("llm.retain_server.ready",return_value=True):
        assert c.get("/ready",base_url=BASE,environ_overrides=local,headers={"X-Retain-Key":KEY}).json=={"ready":True}
    hosted=create_app({"TESTING":True,"RETAIN_API_KEY":KEY,"RATELIMIT_ENABLED":False}).test_client()
    assert hosted.get("/",headers={"X-Retain-Key":KEY}).status_code==404
