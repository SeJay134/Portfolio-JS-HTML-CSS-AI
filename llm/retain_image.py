"""Report alignment and crops ported from the local Retain Testing prototype."""
import base64
import io
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

CONFIG = json.loads(Path(__file__).with_name("retain_crop_config.json").read_text(encoding="utf-8"))
ZONES = {z["id"]: z for z in CONFIG["zones"]}
Image.MAX_IMAGE_PIXELS = 16_000_000

def decode_image(encoded):
    if not isinstance(encoded, str) or not encoded or len(encoded) > 2400000:
        raise ValueError("Invalid or oversized image.")
    raw = base64.b64decode(encoded, validate=True)
    with Image.open(io.BytesIO(raw)) as im:
        if im.format not in {"JPEG", "PNG", "WEBP"} or im.width * im.height > 16000000:
            raise ValueError("Invalid image.")
        return ImageOps.exif_transpose(im).convert("RGB")

def encode_image(im, fmt="PNG"):
    buf = io.BytesIO()
    im.save(buf, format=fmt, **({"quality": 88} if fmt == "JPEG" else {}))
    return base64.b64encode(buf.getvalue()).decode("ascii")

def ordered_points(points):
    p = np.asarray(points, dtype=np.float32).reshape(4,2)
    sums = p.sum(axis=1); diffs = p[:,1] - p[:,0]
    result = p[[sums.argmin(), diffs.argmin(), sums.argmax(), diffs.argmax()]]
    if len(np.unique(result, axis=0)) != 4:
        raise ValueError("Could not order four corners.")
    return result

def detect_corners(im):
    gray = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2GRAY)
    h,w = gray.shape
    scale = min(1,1100/max(w,h))
    small = cv2.resize(gray,None,fx=scale,fy=scale)
    edges = cv2.Canny(cv2.GaussianBlur(small,(5,5),0),35,110)
    edges = cv2.morphologyEx(edges,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    contours,_ = cv2.findContours(edges,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
    sh,sw = small.shape
    candidates=[]
    for c in sorted(contours,key=cv2.contourArea,reverse=True)[:70]:
        area=cv2.contourArea(c)/(sw*sh)
        if not .58<=area<=.96: continue
        q=cv2.approxPolyDP(c,.025*cv2.arcLength(c,True),True)
        if len(q)!=4 or not cv2.isContourConvex(q): continue
        try: p=ordered_points(q.reshape(4,2))/[sw,sh]
        except ValueError: continue
        expected=np.array(CONFIG["default_corners"])
        score=float(np.mean(np.linalg.norm(p-expected,axis=1)))
        if score<.14: candidates.append((score,p))
    if candidates:
        return min(candidates,key=lambda x:x[0])[1].tolist(),"detected"
    return CONFIG["default_corners"],"estimate"

def align(im,corners):
    p=np.asarray(corners,dtype=np.float32)
    if p.shape!=(4,2) or not np.isfinite(p).all() or (p<0).any() or (p>1).any():
        raise ValueError("Four valid corners required.")
    if not cv2.isContourConvex(p) or cv2.contourArea(p)<.2 or not (p[0,0]<p[1,0] and p[3,0]<p[2,0] and p[0,1]<p[3,1] and p[1,1]<p[2,1]):
        raise ValueError("Invalid report quadrilateral.")
    w,h=CONFIG["size"]
    src=p*np.array([im.width-1,im.height-1],dtype=np.float32)
    dst=np.array([[0,0],[w-1,0],[w-1,h-1],[0,h-1]],np.float32)
    matrix=cv2.getPerspectiveTransform(src,dst)
    return Image.fromarray(cv2.warpPerspective(np.array(im),matrix,(w,h),flags=cv2.INTER_CUBIC))

def prepare(im,corners=None,title_only=False):
    if corners is None:
        corners,frame=detect_corners(im)
    else:
        frame="manual"
    rect=align(im,corners)
    crops={}
    for key,z in ZONES.items():
        if title_only and key!="title": continue
        x1,y1,x2,y2=z["box"]
        crop=rect.crop((round(x1*rect.width),round(y1*rect.height),round(x2*rect.width),round(y2*rect.height)))
        crop=ImageOps.autocontrast(ImageOps.grayscale(crop),cutoff=1).convert("RGB")
        crop.thumbnail((700,240),Image.Resampling.LANCZOS)
        crops[key]=encode_image(crop)
    if title_only:
        return {"crops":crops,"frame":frame}
    return {"preview":encode_image(rect,"JPEG"),"crops":crops,"frame":frame}
