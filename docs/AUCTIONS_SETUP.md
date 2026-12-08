# Private Auctions directory

The `/auctions/` page requires Google OAuth and a database-authorized account. Apply the private auctions migration after the Google profiles migration. The migration does not seed any user identity or auction listings. A trusted database administrator must separately verify the intended owner's Google identity and insert their corresponding project-specific UUID into `public.auction_access`. Never grant this permission merely because an account is authenticated. Only approved listings belong in `public.auctions`; clients have read-only access under RLS.

Preview: set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_ENABLE_GOOGLE_AUTH=true` for the feature branch and use the staging Supabase project. Add the exact stable preview origin plus `/auth/callback/` to the staging authentication redirect allowlist. Do not use production credentials in preview.

Production: provision the schema and verified owner before merging the frontend. Check the correct production OAuth callback, test owner access and denial for other accounts, and confirm anonymous reads and client writes are blocked. Keep owner identifiers and auction data out of Git.
