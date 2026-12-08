import { assertSeoPreviewIsolation } from "./seo-preview-isolation.mjs";
const env = process.env;
if (env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "test/hosted-blog-oauth" ||
    env.BLOG_HOSTED_OAUTH_PREVIEW !== "true" || env.VITE_ENABLE_GOOGLE_AUTH !== "true" ||
    env.VITE_ENABLE_BLOG_ADMIN !== "true" || !/^[a-f0-9]{40}$/.test(env.VERCEL_GIT_COMMIT_SHA ?? "")) {
  const missing = [ ["VERCEL_ENV", env.VERCEL_ENV === "preview"], ["VERCEL_GIT_COMMIT_REF", env.VERCEL_GIT_COMMIT_REF === "test/hosted-blog-oauth"], ["BLOG_HOSTED_OAUTH_PREVIEW", env.BLOG_HOSTED_OAUTH_PREVIEW === "true"], ["VITE_ENABLE_GOOGLE_AUTH", env.VITE_ENABLE_GOOGLE_AUTH === "true"], ["VITE_ENABLE_BLOG_ADMIN", env.VITE_ENABLE_BLOG_ADMIN === "true"], ["VERCEL_GIT_COMMIT_SHA", /^[a-f0-9]{40}$/.test(env.VERCEL_GIT_COMMIT_SHA ?? "")] ].filter(([, ok]) => !ok).map(([name]) => name);
  throw new Error("Hosted OAuth Preview preflight failed: " + missing.join(", "));
}
for (const flag of ["VITE_ENABLE_BLOG_EDITOR","VITE_ENABLE_LIVE_BLOG","VITE_ENABLE_BLOG_DRAFTS","VITE_ENABLE_BLOG_PUBLICATION","REQUIRE_GOOGLE_AUTH","VITE_ENABLE_BLOG_PHOTOS"]) {
  if (env[flag] !== "true") throw new Error("Hosted photo preparation acceptance requires " + flag);
}
for (const flag of ["BLOG_SEO_PREVIEW","VITE_ENABLE_PUBLIC_CHAT_UI","VITE_ENABLE_BLOG_MEDIA","VITE_ENABLE_LOCAL_MEDIA_UPLOAD"]) {
  if (env[flag] !== "false") throw new Error("Unreviewed rollout must remain disabled: " + flag);
}
assertSeoPreviewIsolation({...env,VITE_ENABLE_LIVE_BLOG:"true"});
if (env.SUPABASE_URL !== env.VITE_SUPABASE_URL || env.SUPABASE_PUBLISHABLE_KEY !== env.VITE_SUPABASE_PUBLISHABLE_KEY)
  throw new Error("Server auth must use the same staging project and publishable key");
console.log("Hosted Studio photo preparation Preview isolation preflight passed");
