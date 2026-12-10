import { timingSafeEqual } from "node:crypto";
import { googleAuthRequired, verifyGoogleUser } from "./authGuard.js";

// Only server-side Vercel Functions import this module.
// Never expose the ngrok origin or Flask secret in the browser bundle.
const allowedTunnelHost = (host) =>
  /(^|\.)(?:ngrok-free\.dev|ngrok-free\.app|ngrok\.app|ngrok\.io)$/.test(host);

function upstreamConfig() {
  const raw = process.env.NGROK_TUNNEL_ORIGIN;
  const key = process.env.LOCAL_FLASK_API_KEY;
  if (!raw || !key || key.length < 24) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !allowedTunnelHost(url.hostname) ||
        url.port || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return null;
    return { origin: url.origin, key };
  } catch {
    return null;
  }
}

const json = (res, status, payload) =>
  res.status(status).setHeader("Cache-Control", "no-store")
    .setHeader("Content-Type", "application/json; charset=utf-8")
    .json(payload);

const cleanSources = (sources) => {
  if (!Array.isArray(sources)) return [];
  return sources.filter((source) => {
    if (!source || typeof source.title !== "string" ||
        typeof source.url !== "string") return false;
    try {
      const url = new URL(source.url);
      return url.protocol === "https:" &&
        !url.username && !url.password &&
        ["github.com", "sergei-luna.vercel.app"].includes(url.hostname);
    } catch { return false; }
  }).slice(0, 5);
};

async function forward(endpoint, req, res, body, deadline) {
  const upstream = upstreamConfig();
  if (!upstream) return json(res, 503, {
    error: "Public assistant is not configured."
  });
  try {
    const response = await fetch(`${upstream.origin}/${endpoint}`, {
      method: body ? "POST" : "GET",
      redirect: "error",
      headers: {
        "X-Local-API-Key": upstream.key,
        "ngrok-skip-browser-warning": "1",
        ...(body ? { "Content-Type": "application/json; charset=utf-8" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(deadline),
    });
    // Never expose upstream details, private error strings or URL.
    if (!response.ok) {
      return json(res, response.status === 429 ? 429 : 503, {
        error: response.status === 429
          ? "Too many requests. Please retry later."
          : "Assistant is unavailable. Please retry later."
      });
    }
    const result = await response.json();
    if (endpoint === "ready") {
      return json(res, 200, {
        status: result?.status === "ready" ? "ready" : "offline"
      });
    }
    if (endpoint === "models") {
      if (typeof result?.chat_ready !== "boolean" || typeof result?.vision_ready !== "boolean")
        return json(res, 502, { error: "Invalid model status." });
      return json(res, 200, { chat_ready: result.chat_ready, vision_ready: result.vision_ready });
    }
    if (endpoint === "vision") {
      if (typeof result?.text !== "string" || !result.text.trim())
        return json(res, 502, { error: "Invalid vision response." });
      return json(res, 200, { text: result.text.slice(0, 10000) });
    }
    if (typeof result?.reply !== "string" || !result.reply.trim())
      return json(res, 502, { error: "Assistant returned an invalid response." });
    return json(res, 200, {
      reply: result.reply.slice(0, 10000),
      sources: cleanSources(result.sources),
    });
  } catch {
    return json(res, 503, { error: "Assistant is unavailable. Please retry later." });
  }
}

export async function chatHandler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed." });
  if (Number(req.headers["content-length"] || 0) > 16000)
    return json(res, 413, { error: "Message is too large." });
  const input = req.body;
  const body = typeof input === "string" ? (() => {
    try { return JSON.parse(input); } catch { return null; }
  })() : input;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      typeof body.message !== "string" || !body.message.trim() ||
      [...body.message].length > 300)
    return json(res, 400, { error: "Provide a message between 1 and 300 characters." });
  if (googleAuthRequired()) {
    const auth = await verifyGoogleUser(req);
    if (!auth.ok) return json(res, auth.status, { error: auth.error });
  }
  return forward("chat", req, res, { message: body.message.trim() }, 125000);
}

export async function readyHandler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  return forward("ready", req, res, null, 4500);
}

export async function modelsHandler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  return forward("models", req, res, null, 4500);
}

// Owner-only diagnostics: independent secret, never reuse the Flask relay key.
// Fail closed until explicitly configured in server-side Vercel settings.
export async function visionHandler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed." });
  const key = process.env.VISION_DIAGNOSTICS_KEY;
  if (!key || key.length < 32 || key === process.env.LOCAL_FLASK_API_KEY)
    return json(res, 503, { error: "Vision diagnostics are not configured." });
  const supplied = req.headers?.authorization;
  const expected = Buffer.from("Bearer " + key);
  const actual = typeof supplied === "string" ? Buffer.from(supplied) : Buffer.alloc(0);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return json(res, 401, { error: "Unauthorized." });
  if (Number(req.headers?.["content-length"] || 0) > 1024 * 1024)
    return json(res, 413, { error: "Image is too large." });
  let body = req.body;
  if (typeof body === "string") {
    if (Buffer.byteLength(body) > 1024 * 1024)
      return json(res, 413, { error: "Image is too large." });
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const image = body?.image;
  if (typeof image !== "string" || !image || image.length > 1000000 ||
      image.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image))
    return json(res, 400, { error: "Provide a base64 PNG image." });
  return forward("vision", req, res, { image }, 125000);
}
