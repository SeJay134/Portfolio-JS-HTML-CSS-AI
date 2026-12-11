# Retain Testing portfolio tool

Route: `/tools/retain-testing/`. It uses the existing Google OAuth return flow and a mandatory server-side Google-only, active-profile check. Restrict the production tool to explicitly authorized Google emails because reports may contain confidential manufacturing data. The frontend does not send the Google token to the AI laptop.

## Main development workflow: existing VS Code project (recommended)

Use the current reviewed branch in the existing checkout (save any uncommitted work first). Keep the same Node dependencies, Python environment and Ollama model. No standalone app, ZIP installer or second checkout is required.

The ignored `.env.local` needs the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` plus `RETAIN_ALLOWED_EMAILS` (your approved Google email). The existing Supabase project must permit the exact development callback `http://127.0.0.1:5001/auth/callback/`. If not, add only that callback to the project's redirect allowlist. Never use a service-role key.

Run `npm run dev:retain` in the VS Code terminal. It checks the installed Python dependencies, existing Ollama model and free ports, generates a temporary private Flask key, and starts the same Vite page and the same Flask API used for hosting. Use `http://127.0.0.1:5001/tools/retain-testing/` and sign in with Google. The DEV-only same-origin Node relay forwards to fixed loopback port 8765 and enforces the same Google-only active profile and approved-email checks as production. The browser never gets the Flask key. This mode cannot be enabled in production or through a client request. Ctrl+C stops both processes. If the Python preflight reports missing imports, install only the requirements in the existing venv.

Test `C:\\AI-Test\\test.jpg` first, review the seven crop images and every extracted value, then download and open XLSX and ZIP. Repeat with multiple test photos and an unrelated image. This does not modify the local workbook. Do not tunnel the Vite dev process. After actual model accuracy, export and Google login are verified, stop the combined dev launcher and start the hosted service below with its own persistent secret. Configure the existing Vercel Preview auth variables and the Retain-only tunnel settings; test Preview before merging.

## Optional standalone diagnostics (not required for Portfolio)

Run `START-RETAIN-LOCAL.bat` from the checkout. It creates a separate Python 3.12/3.11 environment, installs the same Flask/OpenCV dependencies, and opens http://127.0.0.1:8765/. Start Ollama first. No tunnel, Google configuration, existing Excel access, or PC2 changes are needed. The diagnostic UI uses the exact production /ready, /prepare and /extract routes through a loopback-only wrapper with a per-process random key. Never tunnel the diagnostic listener. Stop it before starting the hosted Flask server.

Select Title crop only and test the existing title-test.png, then select Full report with test.jpg and preview all seven crops before recognition. Record elapsed time and compare actual values with the printed document. Multiple files are processed sequentially. Download diagnostic JSON for review. This page is for model and server validation only; the Portfolio Google gate and XLSX/ZIP export remain in the Portfolio frontend.

## Hosted use: one computer, one ngrok tunnel (recommended)

Both AI tools run on whichever computer is active. Use the existing project, Python environment, public-only chat settings and ngrok account/domain. No second tunnel and no LAN connection between computers are needed.

1. Stop the combined local development launcher and the previous chat Flask listener on port 5002. Keep Ollama running, with the configured chat model and qwen3.5:4b available. Preserve the existing chat key, PUBLIC_ONLY_MODE=true, REQUIRE_API_KEY=true, TRUSTED_HOSTS (including the existing ngrok hostname), and other chat settings in the ignored .env file. Set a separate persistent RETAIN_API_KEY there (at least 32 random characters). Do not share or commit either key.
2. In the existing VS Code Python environment run `python -m llm.gateway`. It mounts the two existing Flask applications on one port (LOCAL_API_PORT, default 5002). Chat `/chat`, `/ready`, `/health` keep their existing paths. Retain `/retain/ready`, `/retain/prepare`, `/retain/extract` uses its separate key, request size and rate limits. Both share one model generation gate to protect a weak computer. Only the public-only chat configuration can start this gateway. If you need independent local development, stop this hosted process first and use `npm run dev:retain` as before.
3. Keep the existing ngrok tunnel forwarding to port 5002, or restart the same existing ngrok command/account/domain on the active machine. Do not expose Vite or Ollama. To move to another PC, stop the old gateway and tunnel, copy the ignored settings securely and start the same commands there with the same reserved/account dev domain. Install models/dependencies as needed.
4. In Vercel Production set only `RETAIN_API_KEY` (same as Flask) and `RETAIN_ALLOWED_EMAILS` (approved Google addresses). Keep `NGROK_TUNNEL_ORIGIN` and `LOCAL_FLASK_API_KEY` unchanged. Do not set `RETAIN_TUNNEL_ORIGIN` for the shared gateway; remove a stale separate override if present. Redeploy after changing settings. Verify chat readiness first, then Google login and one full report through the production Retain page. If chat or Retain fails, stop the gateway and restart the original chat server; the chat URL is unchanged.

## Alternative: separate dedicated Retain tunnel (optional)

For a deployment on two independent hosts, Retain can still use its own loopback service and explicit ngrok tunnel. Keep Ollama bound to loopback.

1. Check out this branch/revision on the weak computer, use Python 3.11/3.12 and a venv, install `python -m pip install -r requirements-retain.txt`. Existing Ollama model: `qwen3.5:4b`.
2. In a PowerShell session set a new random secret of at least 32 characters in `$env:RETAIN_API_KEY`. Do not commit or paste it in chat. Start a separate ngrok HTTPS tunnel to port 8765 (e.g. `ngrok http 8765`), then set `$env:RETAIN_TRUSTED_HOSTS="localhost,127.0.0.1,<assigned ngrok hostname>"`. Launch `waitress-serve --listen=127.0.0.1:8765 --threads=4 llm.retain_server:app`. Do not expose Ollama itself. Only the Flask relay is tunneled. Keep PC2 separate.
3. Configure Vercel Preview environment, server-only: `RETAIN_TUNNEL_ORIGIN` = exact HTTPS origin without path, `RETAIN_API_KEY` = matching secret, `RETAIN_ALLOWED_EMAILS` = comma-separated approved Google emails. Existing Supabase settings and active profiles must be configured for Preview. The tool is disabled if any required backend setting is missing. Never reuse the chatbot key.
4. Open the Preview, sign in with the allowed Google account, upload non-sensitive test reports. Verify each of seven crops and 11 fields. Confirm reviewed rows. Download Excel and ZIP and open both; verify number formats and dates. Wrong document title is excluded. Rotate or reupload if alignment fails.
5. Enable Production env and deploy only after this test succeeds. Use a separate ngrok account/agent configuration if your existing tunnel plan prevents a second tunnel.

## Behavior

Up to 30 images per batch, JPEG/PNG/WebP. Browser resizes to 2000px max edge; original files are unchanged. OpenCV alignment uses the same seven normalized crop regions as the local prototype. Qwen uses fixed zone prompts, no thinking or RAG, sequential calls, context 2048 with 4096 fallback. A single global generation gate protects the laptop. Browser review is mandatory. The spreadsheet is a new file with the same eleven headers as the provided example, not a modification of the existing Windows workbook. ZIP contains one XLSX per reviewed photo. Formula rules start with P100:EHB → EHB-M-20; P400/P500:EHB → EHB-L-20; additional rules are session-only. Missing/unrecognized combinations are blank until confirmed or entered manually.

## Verification and privacy

The browser uses the existing on-device content screening and policy acknowledgment. This is not a guarantee of safety, and the allowlist is the server-side access boundary. Images travel through the Vercel relay and ngrok to the weak computer; the new service does not intentionally persist report images/results. The Retain application does not load portfolio RAG, access local Excel, or send data to a third-party AI provider. In shared mode it has its own protected routes under the existing tunnel. Do not commit actual manufacturing photos or workbooks to GitHub. Tests use synthetic fixtures and mocked Ollama and authorization; real device inference requires the running local service and the approved user's Google session.
