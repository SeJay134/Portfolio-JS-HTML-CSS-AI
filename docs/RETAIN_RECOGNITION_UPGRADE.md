# Retain Testing — recognition upgrade plan

Status: implementation in progress. Starter rules approved for testing; full private catalog and real-device benchmark remain outstanding.

## Observed behavior

The current frontend caps each selection at 30 files. It prepares seven crops per file, recognizes the title first, and stops further AI extraction when the title fails. However, it appends rejected documents to the same review list as valid reports. The server has per-route rate limits (30 prepare/minute, 75 extract/minute, default 90/minute), and the shared gateway permits one generation at a time. Formula lookup currently uses a session-only mapping from pallet prefix plus film type; no canonical film catalog is enforced.

## Phase 1 — 100 files and title-first screening

- Use one shared maximum of 100 files per batch (retain 20 MB/image and existing image formats).
- Screen and classify each image before extracting data fields. Initially reuse existing Qwen title crop and sequential calls; avoid expensive full-image inference. Separate rejected title, unreadable title, transport failure, and content-screening failure. No data extraction after an invalid/unreadable title. Preserve strict normalized exact title matching: Highlight Ultimate Test Plot.
- Only valid reports enter the review queue. Display counts for selected, checked, accepted, rejected, uncertain, failed, processed and remaining; provide a collapsed diagnostic list of file names/reasons, not empty Excel rows. Never export rejected or unreviewed reports.
- Evaluate a two-pass workflow: screen all titles first, then extract six remaining zones for accepted files; optionally process accepted files immediately after their title while streaming progress. Do not store all seven base64 crops for rejected files. For larger batches keep memory bounded, release discarded previews, and allow cancellation/resume of remaining files in the current session.
- Make 429 handling bounded and visible, respect Retry-After when provided, distinguish rate limits and busy gateway from title mismatch; preserve completed rows. Measure actual throughput before changing server limits. Maintain one Ollama generation gate across both tools.

## Phase 2 — approved film catalog and deterministic formula lookup

Preferred: a private, operator-maintained JSON or CSV catalog on the active AI host (ignored by Git, since the repo is public and production codes may be confidential). Load and validate on startup or explicit reload. Provide a read-only catalog to authorized Retain users via the existing protected relay; no new public endpoint without Google/allowlist/key checks. Copy the same private catalog when moving the gateway between computers. Alternative: versioned catalog in the repo only if the owner confirms it is non-confidential; database-backed admin catalog if multi-user editing is needed later.

Known examples supplied by the owner, not a complete catalog:
- AM1 -> APEX-L-38 (film-wide mapping per current instruction; verify exceptions)
- AML -> formula unknown
- EHB: P100 -> EHB-M-20; P400/P500 -> EHB-L-20 (existing rules; retain until confirmed)
- AMT is not a valid film type. Owner prefers AM1 for this observed OCR confusion. Do not assume an edit-distance tie is reliable: AM1 and AML both differ from AMT by one character. Make an explicitly approved AMT alias to AM1 visible and reviewable; otherwise present both candidates with the original crop and leave unresolved. Do not invent an AML formula.

Resolution order: normalize case/outer whitespace; exact catalog match; explicitly approved aliases; unique conservative similarity suggestion (never silently resolve ties); unresolved/manual review. For formula resolution prefer an explicit line-specific override, then film-wide default, then blank with warning. Recalculate formula on film/line edits without silently overwriting an intentional manual override. Preserve raw OCR text and corrections for review; final Excel remains the existing 11 columns. Unknown codes and ambiguous corrections require confirmation or a valid catalog addition; no fabricated values.

## Phase 3 — accuracy and speed

- Add catalog candidates to the film-type recognition prompt; retain raw transcription, validate deterministically after Ollama. Avoid asking model to invent formulas.
- Measure title and each extraction zone on a labeled, permitted test set. Compare Qwen-only versus a lightweight local printed-text OCR prefilter (e.g. Tesseract if installed or another evaluated engine); no new dependency until benchmark. If an OCR prefilter is adopted, use Qwen fallback for uncertain titles to protect recall; handwritten fields remain Qwen initially.
- Add per-zone retry and show original crop, raw result, corrected result, elapsed time. Never autocorrect numeric measurements by fuzzy matching. Keep strict review for pallet, gauge, forces, stretch and cling.
- Verify actual weak-machine and hosted shared-gateway performance; retain Google gate, separate keys, existing tunnel and Excel/ZIP formats.

## Acceptance tests

- 100 images with five valid titles: five review rows, 95 rejected/uncertain as appropriate; exactly 100 title calls and 30 non-title calls in the ideal Qwen-only case (excluding retries/failures); rejected files never get data extraction or exported rows.
- Similar unrelated title, blank title, unreadable title, rotated title, timeout and 429: distinguish outcomes, no silent misclassification as a valid report.
- Exact AM1 -> APEX-L-38; exact AML remains AML and formula blank until provided; AMT shows original and approved alias/suggestion, never an invented formula; tied and unknown types require review.
- EHB line-specific rules remain intact; edits recalculate correct formulas; manual overrides explicit; no leaked catalog/keys or report images in Git or logs.
- Existing chat endpoints, gateway concurrency, local dev, Google authentication and XLSX/ZIP regression tests pass.

## Before implementation

Obtain a complete approved film-type/formula list, including line/gauge exceptions and explicit aliases. Do not commit operational or confidential source workbooks. Confirm whether the catalog may be exposed to authorized users or should stay server-side only. Use synthetic fixtures for CI and actual permitted reports locally. 
