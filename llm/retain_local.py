"""Loopback-only diagnostic UI for the same Flask API used by Portfolio.

Do not tunnel this listener. For hosted use run llm.retain_server:app instead.
"""
import argparse
import secrets
from pathlib import Path
from waitress import serve
from werkzeug.wrappers import Response
from llm.retain_server import create_app

HTML = Path(__file__).with_name("retain_local.html")

def make_local_app(port=8765, key=None, config=None):
    key=key or secrets.token_hex(32)
    origin=f"http://127.0.0.1:{port}"
    app=create_app({**(config or {}),"RETAIN_API_KEY":key,"TRUSTED_HOSTS":["127.0.0.1"]})
    def local(environ,start_response):
        # This diagnostic page never exists in the hosted WSGI application.
        if (environ.get("HTTP_HOST") != f"127.0.0.1:{port}"
            or environ.get("HTTP_ORIGIN",origin)!=origin
            or environ.get("HTTP_SEC_FETCH_SITE") == "cross-site"
            or environ.get("REMOTE_ADDR") != "127.0.0.1"):
            return Response("Local access only.",status=403)(environ,start_response)
        if environ.get("PATH_INFO")=="/" and environ.get("REQUEST_METHOD")=="GET":
            nonce=secrets.token_hex(16)
            page=HTML.read_text(encoding="utf-8").replace("__LOCAL_KEY__",key).replace("__NONCE__",nonce)
            return Response(page,content_type="text/html; charset=utf-8",headers={
                "Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY",
                "Content-Security-Policy":f"default-src 'none'; script-src 'nonce-{nonce}'; style-src 'nonce-{nonce}'; img-src data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
            })(environ,start_response)
        return app(environ,start_response)
    return local

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--port",type=int,default=8765)
    args=p.parse_args()
    print(f"Retain local diagnostics: http://127.0.0.1:{args.port}/",flush=True)
    print("LOCAL ONLY. Do not expose through ngrok. Ctrl+C to stop.",flush=True)
    serve(make_local_app(args.port),listen=f"127.0.0.1:{args.port}",threads=4)

if __name__=="__main__":
    main()
