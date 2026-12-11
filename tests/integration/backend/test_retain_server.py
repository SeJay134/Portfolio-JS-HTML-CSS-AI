import base64
import io
from unittest.mock import patch
import pytest
from PIL import Image, ImageDraw

from llm.retain_image import CONFIG, ZONES, decode_image, prepare
from llm.retain_server import create_app, extract

KEY="retain-test-only-12345678901234567890"
HEADERS={"X-Retain-Key":KEY}

def sample_image():
    im=Image.new("RGB",(1400,1080),"white")
    draw=ImageDraw.Draw(im)
    draw.rectangle((77,29,1308,1015),fill="#dddddd",outline="black",width=4)
    draw.text((400,40),"Highlight Ultimate Test Plot",fill="black")
    return im

def png(im):
    buf=io.BytesIO()
    im.save(buf,format="PNG")
    return base64.b64encode(buf.getvalue()).decode()

@pytest.fixture
def client():
    return create_app({"TESTING":True,"RATELIMIT_ENABLED":False,"RETAIN_API_KEY":KEY}).test_client()

def test_crop_geometry_and_bounds():
    result=prepare(sample_image(),CONFIG["default_corners"])
    assert set(result["crops"])==set(ZONES)
    for value in result["crops"].values():
        im=decode_image(value)
        assert 0<im.width<=700 and 0<im.height<=240

def test_api_fails_closed(client):
    assert client.get("/ready").status_code==401
    assert client.post("/prepare",json={"image":png(sample_image())}).status_code==401
    assert client.post("/extract",json={"zone":"title","image":"abc"}).status_code==401
    assert create_app({"TESTING":True,"RETAIN_API_KEY":""}).test_client().get("/ready").status_code==503

def test_authorized_prepare_and_ready(client):
    with patch("llm.retain_server.ready",return_value=True):
        assert client.get("/ready",headers=HEADERS).json=={"ready":True}
    response=client.post("/prepare",headers=HEADERS,json={"image":png(sample_image()),"rotation":0,"corners":CONFIG["default_corners"]})
    assert response.status_code==200
    assert set(response.json["crops"])==set(ZONES)
    assert client.post("/prepare",headers=HEADERS,json={"image":"garbage"}).status_code==400

def test_extract_uses_only_fixed_model_and_zone():
    image=png(Image.new("RGB",(300,80),"white"))
    with patch("llm.retain_server.ollama",return_value={"message":{"content":'{"unwind_force":"6.60","stretch_force":"74.46","take_up_force":"6.55","other":"ignored"}'}}) as mock:
        assert extract("forces",image)=={"values":{"unwind_force":"6.60","stretch_force":"74.46","take_up_force":"6.55"}}
        payload=mock.call_args.args[1]
        assert payload["model"]=="qwen3.5:4b" and payload["think"] is False
        assert payload["options"]["num_ctx"]==2048
        assert payload["format"]["required"]==ZONES["forces"]["keys"]
    with pytest.raises(ValueError): extract("unknown",image)

def test_extract_validation_and_auth(client):
    with patch("llm.retain_server.extract",return_value={"values":{"document_type":"Highlight Ultimate Test Plot"}}):
        result=client.post("/extract",headers=HEADERS,json={"zone":"title","image":png(Image.new("RGB",(300,80)))})
        assert result.status_code==200
    assert client.post("/extract",headers=HEADERS,json={"zone":"unknown","image":"abc"}).status_code==400
