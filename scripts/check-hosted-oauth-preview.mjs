import { assertSeoPreviewIsolation } from "./seo-preview-isolation.mjs";
const env = process.env;
if (env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "test/hosted-blog-oauth" ||
    env.BLOG_HOSTED_OAUTH_PREVIEW !== "true" || env.VITE_ENABLE_GOOGLE_AUTH !== "true" ||
    env.VITE_ENABLE_BLOG_ADMIN !== "true" || !/^[a-f0-9]{40}$/.test(env.VERCEL_GIT_COMMIT_SHA ?? "")) {
  throw new Error("Hosted OAuth testing branch requires explicitly scoped Preview configuration");
}
for (const flag of ["BLOG_SEO_PREVIEW","VITE_ENABLE_LIVE_BLOG","VITE_ENABLE_BLOG_DRAFTS","VITE_ENABLE_BLOG_PUBLICATION","VITE_ENABLE_PUBLIC_CHAT_UI","VITE_ENABLE_BLOG_MEDIA"]) {
  if (env[flag] !== "false") throw new Error("Non-OAuth rollout flags must be disabled");
}
assertSeoPreviewIsolation({...env,VITE_ENABLE_LIVE_BLOG:"true"});
if (env.SUPABASE_URL !== env.VITE_SUPABASE_URL || env.SUPABASE_PUBLISHABLE_KEY !== env.VITE_SUPABASE_PUBLISHABLE_KEY)
  throw new Error("Server auth must use the same staging project and publishable key");
console.log("Hosted OAuth Preview isolation preflight passed");
