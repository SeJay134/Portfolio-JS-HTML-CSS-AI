import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { modelsHandler, visionHandler } from "../../../server/chatBridge.js";
const originalFetch = globalThis.fetch;
const keys = ["NGROK_TUNNEL_ORIGIN", "LOCAL_FLASK_API_KEY", "VISION_DIAGNOSTICS_KEY"];
const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const k of keys) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
function res() {
  return { status(code) { this.code = code; return this; },
    setHeader() { return this; }, json(body) { this.body = body; return this; } };
}
function configure() {
  process.env.NGROK_TUNNEL_ORIGIN = "https://test.ngrok-free.app";
  process.env.LOCAL_FLASK_API_KEY = "test-only-local-key-0123456789";
  process.env.VISION_DIAGNOSTICS_KEY = "test-only-diagnostics-key-0123456789";
}
test("models returns only readiness booleans", async () => {
  configure();
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://test.ngrok-free.app/models");
    assert.equal(options.method, "GET");
    return {ok:true,json:async()=>({chat_ready:true,vision_ready:false,private:"hidden"})};
  };
  const r = res(); await modelsHandler({method:"GET"},r);
  assert.equal(r.code,200);
  assert.deepEqual(r.body,{chat_ready:true,vision_ready:false});
});
test("vision fails closed and rejects unauthorized access", async () => {
  configure(); delete process.env.VISION_DIAGNOSTICS_KEY;
  globalThis.fetch = () => { throw Error("must not call upstream"); };
  const req = {method:"POST",headers:{},body:{image:"YWJj"}};
  const a=res(); await visionHandler(req,a); assert.equal(a.code,503);
  configure(); const b=res(); await visionHandler(req,b); assert.equal(b.code,401);
});
test("vision forwards only image and relay key", async () => {
  configure();
  globalThis.fetch = async (url, options) => {
    assert.equal(url,"https://test.ngrok-free.app/vision");
    assert.equal(options.method,"POST");
    assert.equal(options.headers["X-Local-API-Key"],process.env.LOCAL_FLASK_API_KEY);
    assert.equal(options.headers.Authorization,undefined);
    assert.deepEqual(JSON.parse(options.body),{image:"YWJj"});
    return {ok:true,json:async()=>({text:"test",private:"hidden"})};
  };
  const r=res(); await visionHandler({method:"POST",headers:{authorization:"Bearer "+process.env.VISION_DIAGNOSTICS_KEY},body:{image:"YWJj",model:"other"}},r);
  assert.equal(r.code,200); assert.deepEqual(r.body,{text:"test"});
});
