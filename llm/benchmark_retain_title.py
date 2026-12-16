"""Private, opt-in title benchmark. Does not change runtime OCR settings.

Manifest JSON: [{"path": "C:/AI-Test/report.jpg", "valid": true},
                {"path": "C:/AI-Test/other.jpg", "valid": false}]
Run: python -m llm.benchmark_retain_title data/title-benchmark.json
Optional --tesseract C:/Program Files/Tesseract-OCR/tesseract.exe
Stop the running AI gateway before benchmarking (direct Ollama calls).
"""
import argparse
import base64
import json
import shutil
import subprocess
import time
from pathlib import Path

from PIL import Image, ImageOps
from llm.retain_image import prepare
from llm.retain_server import extract

def matches(text):
    return " ".join(str(text or "").lower().split()) == "highlight ultimate test plot"

def title_crop(path):
    with Image.open(path) as original:
        im=ImageOps.exif_transpose(original).convert("RGB")
        if im.height>im.width: im=im.rotate(90,expand=True)
        im.thumbnail((2000,2000),Image.Resampling.LANCZOS)
        return prepare(im,title_only=True)["crops"]["title"]

def tesseract_title(executable,crop):
    # Feed the PNG through stdin; do not write production photos to disk.
    result=subprocess.run([executable,"stdin","stdout","-l","eng","--psm","7"],
                          input=base64.b64decode(crop),capture_output=True,timeout=15,check=True)
    return result.stdout.decode("utf-8",errors="replace").strip()

def record(stats,expected,text,elapsed):
    stats["seconds"]+=elapsed
    positive=matches(text)
    if positive and expected: stats["true_positive"]+=1
    elif positive: stats["false_positive"]+=1
    elif expected: stats["false_negative"]+=1
    else: stats["true_negative"]+=1

def main():
    p=argparse.ArgumentParser()
    p.add_argument("manifest",type=Path)
    p.add_argument("--tesseract",default=shutil.which("tesseract"))
    p.add_argument("--ocr-only",action="store_true",help="Do not call Qwen.")
    args=p.parse_args()
    manifest=json.loads(args.manifest.read_text(encoding="utf-8-sig"))
    if not isinstance(manifest,list) or not 1<=len(manifest)<=100:
        raise ValueError("Provide 1–100 labeled samples.")
    for item in manifest:
        if not isinstance(item,dict) or type(item.get("valid")) is not bool or not isinstance(item.get("path"),str):
            raise ValueError("Each sample requires path and Boolean valid.")
    if args.ocr_only and not args.tesseract:
        p.error("Tesseract is not installed or no executable path supplied.")
    engines={}
    if not args.ocr_only: engines["qwen"]=lambda crop:extract("title",crop)["values"]["document_type"]
    if args.tesseract: engines["tesseract"]=lambda crop:tesseract_title(args.tesseract,crop)
    else: print("Tesseract not found; measuring Qwen only.")
    stats={k:dict(seconds=0.0,true_positive=0,true_negative=0,false_positive=0,false_negative=0,errors=0) for k in engines}
    for i,item in enumerate(manifest):
        path=Path(item["path"])
        if not path.is_absolute(): path=args.manifest.parent/path
        print(f"Sample {i+1}/{len(manifest)}",flush=True)
        try: crop=title_crop(path)
        except Exception:
            for stat in stats.values(): stat["errors"]+=1
            continue
        for name,engine in engines.items():
            start=time.perf_counter()
            try: record(stats[name],item["valid"],engine(crop),time.perf_counter()-start)
            except Exception: stats[name]["errors"]+=1
    for stat in stats.values(): stat["seconds"]=round(stat["seconds"],2)
    print(json.dumps(stats,indent=2))
    print("Keep Qwen fallback unless accuracy and false negatives are acceptable. Results are local and aggregate only.")

if __name__=="__main__":
    main()
