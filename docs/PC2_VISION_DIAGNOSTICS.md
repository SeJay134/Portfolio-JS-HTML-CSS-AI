# PC2 vision diagnostics

The existing chat model and routes remain unchanged. The new vision model defaults to `qwen3.5:4b`.

- `GET /api/models`: returns only `chat_ready` and `vision_ready` booleans from the local Ollama model list; this does not prove inference works.
- `POST /api/vision`: accepts JSON `{"image":"<raw base64 PNG>"}`, returns `{"text":"..."}`. PNG only, 1,000,000 base64 characters max, 4096px per side, 8 megapixels maximum. No arbitrary model, prompt, local path, or URL accepted. No RAG/history. Shared generation gate and rate limits apply.
- Set a separate random server-only `VISION_DIAGNOSTICS_KEY` (at least 32 characters) in Vercel Preview first; use `Authorization: Bearer <key>` on vision requests. Never reuse the Flask relay key, commit credentials, or put them in browser code. Unconfigured vision fails closed.
- Existing Flask API-key authentication covers both new upstream routes in the public tunnel configuration. Keep the server loopback-only and PUBLIC_ONLY_MODE enabled.
- PC2 must actually run this revision. Review and update the checkout and restart the existing Waitress service using its current environment (see LOCAL_NGROK_PUBLIC_BETA.md). A GitHub/Vercel deployment alone cannot restart PC2.
- Test /api/ready first, then /api/models. Send a small non-sensitive PNG with known printed text using the authorized POST; compare returned text with the source. Do not use confidential production documents in this initial test. Do not infer accuracy from model readiness.
- This is a diagnostic API, not yet the Image to Excel UI or a validated extraction schema. No model switch for the existing chat.
