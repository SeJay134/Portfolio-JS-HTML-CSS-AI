import json
from copy import deepcopy
from unittest.mock import patch
import pytest
from PIL import Image
from llm.retain_catalog import DEFAULT, load_catalog, validate_catalog
from llm.import_retain_catalog import draft_from_rows, workbook_rows
from llm.retain_image import CONFIG, prepare, encode_image
from llm.retain_server import create_app, extract

KEY="retain-test-only-12345678901234567890"
HEADERS={"X-Retain-Key":KEY}

def test_title_only_prepares_one_crop_and_no_preview():
    image=Image.new("RGB",(1400,1080),"white")
    result=prepare(image,CONFIG["default_corners"],title_only=True)
    assert set(result["crops"])=={"title"}
    assert "preview" not in result
    c=create_app({"TESTING":True,"RETAIN_API_KEY":KEY,"RATELIMIT_ENABLED":False}).test_client()
    r=c.post("/prepare",headers=HEADERS,json={"image":encode_image(image),"title_only":True,"corners":CONFIG["default_corners"]})
    assert r.status_code==200 and set(r.json["crops"])=={"title"} and "preview" not in r.json

def test_catalog_private_file_and_invalid_conflicts(tmp_path):
    path=tmp_path/"catalog.json"
    assert load_catalog(path)["source"]=="starter"
    path.write_text(json.dumps([{"code":"ABC","formula":"ABC-1","aliases":[],"by_line":{}}]))
    assert load_catalog(path)["films"][0]["code"]=="ABC"
    entries=deepcopy(DEFAULT)
    entries[0]["aliases"]=["AML"]
    with pytest.raises(ValueError):validate_catalog(entries)

def test_catalog_requires_key():
    c=create_app({"TESTING":True,"RETAIN_API_KEY":KEY,"RATELIMIT_ENABLED":False}).test_client()
    assert c.get("/catalog").status_code==401
    with patch("llm.retain_server.load_catalog",return_value={"films":DEFAULT,"source":"starter"}):
        assert c.get("/catalog",headers=HEADERS).json["films"][0]["code"]=="AM1"

def test_film_prompt_preserves_raw_code():
    img=encode_image(Image.new("RGB",(200,50)))
    with patch("llm.retain_server.load_catalog",return_value={"films":DEFAULT,"source":"starter"}),patch("llm.retain_server.ollama",return_value={"message":{"content":'{"film_type":"AMT"}'}}) as model:
        assert extract("film_type",img)=={"values":{"film_type":"AMT"}}
        assert "AM1" in model.call_args.args[1]["messages"][0]["content"]

def test_import_draft_keeps_conflicts_and_original_workbook(tmp_path):
    from openpyxl import Workbook
    path=tmp_path/"source.xlsx"
    book=Workbook();ws=book.active
    ws.append(["Date","Pallet Number","Film Type","Formula"])
    ws.append(["2026-12-09","P5000001","XYZ","FORM-A"])
    ws.append(["2026-12-09","P5000002","XYZ","FORM-B"])
    ws.append(["2026-12-09","P4000001","ABC","FORM-C"])
    ws.append(["2026-12-09","P1000001","AM1","OTHER"])
    book.save(path);book.close()
    before=path.read_bytes()
    films,conflicts,skipped=draft_from_rows(workbook_rows(path))
    assert conflicts["XYZ:P500"]==["FORM-A","FORM-B"]
    assert conflicts["AM1:P100"]==["APEX-L-38","OTHER"]
    assert next(f for f in films if f["code"]=="ABC")["by_line"]=={"P400":"FORM-C"}
    assert not any(f["code"]=="XYZ" for f in films)
    assert skipped==0 and path.read_bytes()==before
