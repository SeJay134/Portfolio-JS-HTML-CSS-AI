"""One portable public-only AI entry point for the existing ngrok tunnel.

Run with python -m llm.gateway, instead of llm.app, on the active AI computer.
The existing chat paths are unchanged; Retain is mounted under /retain.
The two Flask applications retain separate authentication and body-size limits.
"""
import hmac
import os
import threading

from dotenv import load_dotenv
from waitress import serve
from werkzeug.middleware.dispatcher import DispatcherMiddleware

from llm.app import create_app as create_chat
from llm.retain_server import create_app as create_retain

load_dotenv()

def create_gateway(chat_config=None, retain_config=None, chat_service=None):
    gate = threading.BoundedSemaphore(1)
    chat = create_chat(chat_config, service=chat_service, generation_gate=gate)
    # Never let the public tunnel expose the private local RAG mode.
    if not chat.config["PUBLIC_ONLY_MODE"] or not chat.config["REQUIRE_API_KEY"]:
        raise RuntimeError("Shared gateway requires PUBLIC_ONLY_MODE=true and REQUIRE_API_KEY=true.")
    retain = create_retain({
        **(retain_config or {}),
        "TRUSTED_HOSTS": list(chat.config["TRUSTED_HOSTS"]),
    }, generation_gate=gate)
    chat_key = chat.config["LOCAL_API_KEY"]
    retain_key = retain.config["RETAIN_API_KEY"]
    if not isinstance(retain_key, str) or len(retain_key) < 32:
        raise RuntimeError("Set a persistent separate RETAIN_API_KEY (at least 32 characters).")
    if hmac.compare_digest(chat_key.encode("utf-8"), retain_key.encode("utf-8")):
        raise RuntimeError("Chat and Retain must use different API keys.")
    return DispatcherMiddleware(chat, {"/retain": retain})

def main():
    app = create_gateway()
    port = int(os.getenv("LOCAL_API_PORT", "5002"))
    print(f"Portfolio AI gateway: 127.0.0.1:{port} — /chat, /ready, /retain/ready, /retain/prepare, /retain/extract", flush=True)
    print("One shared model generation at a time. Keep Ollama and gateway on loopback.", flush=True)
    serve(app, listen=f"127.0.0.1:{port}", threads=6)

if __name__ == "__main__":
    main()
