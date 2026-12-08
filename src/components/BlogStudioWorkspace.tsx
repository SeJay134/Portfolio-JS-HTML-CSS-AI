import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { BlogArticle } from "./BlogContent";
import { fitsDraft, MAX_BLOCKS, MAX_DRAFTS, MAX_TEXT, moveBlock, newBlock, newDraft, previewPost, slugFromTitle,
  type BlockKind, type StudioBlock, type StudioDraft, mediaReferenceCount, publicationIssues, publicationFieldErrors, type StudioFeedbackKind, type StudioFeedbackHandler } from "../data/blogStudio";
import { safeBlogHref, type RichRun } from "../data/blogRichText";
import { useStudioDrafts } from "../hooks/useStudioDrafts";
import { publicationEnabled, type RevisionSummary } from "../data/blogDraftRepository";
import { PublicationChecklist, StudioPublicationPanel } from "./StudioPublicationPanel";

import { DraftMediaPicker, ImageFields, PrivateArticleImage } from "./DraftMediaControls";
import { localMediaUploadEnabled } from "../lib/studioMediaUpload";

const StudioPhotoPanel = lazy(() => import("./StudioPhotoPanel").then(module => ({ default: module.StudioPhotoPanel })));

const kinds: { value: BlockKind; label: string }[] = [
  { value: "paragraph", label: "Paragraph" }, { value: "heading", label: "Heading" },
  { value: "quote", label: "Quote" }, { value: "list", label: "Bullet list" }, { value: "code", label: "Code" },
];
const uid = () => crypto.randomUUID();

function BlockEditor({ block, index, count, onChange, onMove, onRemove, bodyMissing = false }: {
  block: StudioBlock; index: number; count: number; onChange: (block: StudioBlock) => void;
  onMove: (direction: -1 | 1) => void; onRemove: () => void; bodyMissing?: boolean;
}) {
  const label = "Block " + (index + 1);
  const changeRun = (i: number, changes: Partial<RichRun>) =>
    onChange({ ...block, runs: block.runs.map((run, j) => j === i ? { ...run, ...changes } : run) });
  return <fieldset className="studio-block">
    <legend>{label} · {kinds.find(kind => kind.value === block.kind)?.label ?? (block.kind === "image" ? "Image" : "Gallery")}</legend>
    <div className="studio-actions">
      <button type="button" onClick={() => onMove(-1)} disabled={!index} aria-label={label + " move up"}>↑ Up</button>
      <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={label + " move down"}>↓ Down</button>
      <button type="button" onClick={onRemove} aria-label={label + " remove"}>Remove</button>
    </div>
    {block.kind === "image" || block.kind === "gallery" ? <>
      {(block.images ?? []).map((image,i)=><div key={image.assetId}>
        <ImageFields image={image} label={label+" photo "+(i+1)} onChange={next=>onChange({...block,images:block.images!.map((a,j)=>i===j?next:a)})}/>
        {block.kind==="gallery"&&<div className="studio-actions">
          <button type="button" disabled={i===0} onClick={()=>{const next=[...block.images!];[next[i-1],next[i]]=[next[i],next[i-1]];onChange({...block,images:next});}}>Photo up</button>
          <button type="button" disabled={i===block.images!.length-1} onClick={()=>{const next=[...block.images!];[next[i+1],next[i]]=[next[i],next[i+1]];onChange({...block,images:next});}}>Photo down</button>
          <button type="button" onClick={()=>{const next=block.images!.filter((_,j)=>j!==i);onChange({...block,kind:next.length===1?"image":"gallery",images:next});}}>Remove photo</button>
        </div>}
      </div>)}
    </> : block.kind === "paragraph" ? <>
      {block.runs.map((run, i) => {
        const name = label + " text part " + (i + 1);
        return <div className="studio-run" key={i}>
          <div className="studio-actions" aria-label={name + " formatting"}>
            <button type="button" aria-pressed={!!run.bold} aria-label={name + " bold"} onClick={() => changeRun(i, { bold: !run.bold })}><strong>B</strong> Bold</button>
            <button type="button" aria-pressed={!!run.italic} aria-label={name + " italic"} onClick={() => changeRun(i, { italic: !run.italic })}><em>I</em> Italic</button>
            {block.runs.length > 1 && <button type="button" aria-label={name + " remove"} onClick={() => onChange({ ...block, runs: block.runs.filter((_, j) => j !== i) })}>Remove part</button>}
          </div>
          <label>{name}<textarea aria-label={name} aria-invalid={bodyMissing} aria-describedby={bodyMissing ? "studio-body-error" : undefined} rows={3} maxLength={MAX_TEXT} value={run.text} onChange={event => changeRun(i, { text: event.target.value })} /></label>
          <label>Link for {name.toLowerCase()} (optional)<input type="text" inputMode="url" maxLength={2048} value={run.href ?? ""} aria-invalid={!!run.href && !safeBlogHref(run.href)} onChange={event => changeRun(i, { href: event.target.value || undefined })} placeholder="https://example.com" /></label>
          {!!run.href && !safeBlogHref(run.href) && <p className="studio-error">Use an http/https URL or an internal path.</p>}
        </div>;
      })}
      <button type="button" disabled={block.runs.length >= 50} onClick={() => onChange({ ...block, runs: [...block.runs, { text: "" }] })}>+ Add text part</button>
      <p className="studio-hint">Parts are joined in order; include spaces between them. Format each part separately.</p>
    </> : <>
      {block.kind === "code" && <label>Code language<input maxLength={100} value={block.language} onChange={event => onChange({ ...block, language: event.target.value })} /></label>}
      <label>{label} content{block.kind === "list" ? " (one item per line)" : ""}<textarea aria-invalid={bodyMissing} aria-describedby={bodyMissing ? "studio-body-error" : undefined} rows={block.kind === "heading" ? 2 : 5} maxLength={MAX_TEXT} value={block.text} onChange={event => onChange({ ...block, text: event.target.value })}/></label>
    </>}
  </fieldset>;
}

export function BlogStudioWorkspace({ persistent = false }: { persistent?: boolean }) {
  const [publicationLocked, setPublicationLocked] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: StudioFeedbackKind; message: string } | null>(null);
  const notify: StudioFeedbackHandler = useCallback((kind, message) => setFeedback({ kind, message }), []);
  useEffect(() => {
    if (feedback?.kind !== "success") return;
    const timer = window.setTimeout(() => setFeedback(null), 7000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const store = useStudioDrafts(persistent, publicationLocked, notify);
  const editingLocked = !!store.busy || publicationLocked;
  const publishing = persistent && publicationEnabled();
  const { drafts, setDrafts, dirty } = store;
  const [selected, setSelected] = useState<string | null>(null);
  const [manualSlugs, setManualSlugs] = useState<ReadonlySet<string>>(() => new Set());
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<BlockKind>("paragraph");
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [error, setError] = useState("");
  const draft = drafts.find(item => item.id === selected);
  const [history, setHistory] = useState<{ id: string; rows: RevisionSummary[] } | null>(null);
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const currentFailure = draft && store.failures[draft.id];
  const currentSaved = draft && store.saved[draft.id];
  const fieldErrors = publishing && draft ? publicationFieldErrors(draft) : {};
  function reviewFields() {
    setMode("edit");
    notify("warning", "Complete the highlighted required fields and review the publication checklist.");
  }
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  function addDraft() {
    if (drafts.length >= MAX_DRAFTS || store.loading || store.loadError || store.denied || editingLocked) return;
    const next = newDraft(uid(), uid());
    setDrafts(items => [...items, next]); setSelected(next.id); setMode("edit"); setSearch(""); setError(""); setHistory(null); setHistoryError("");
  }
  function update(changes: Partial<StudioDraft>) {
    if (!draft || editingLocked) return;
    const next = { ...draft, ...changes };
    if (mediaReferenceCount(next)>20) { setError("A draft can contain at most 20 photo references."); return; }
    if (!fitsDraft(next)) { setError("This draft exceeds the 1 MiB local limit. Remove some content."); return; }
    setDrafts(items => items.map(item => item.id === next.id ? next : item)); store.edited(next.id); setError("");
  }
  function updateTitle(title: string) {
    if (!draft) return;
    const autoSlug = !manualSlugs.has(draft.id) && (!draft.slug || (!currentSaved && draft.slug === slugFromTitle(draft.title)));
    update({ title, ...(autoSlug ? { slug: slugFromTitle(title) } : {}) });
  }
  function updateSlug(slug: string) {
    if (!draft || editingLocked) return;
    setManualSlugs(previous => new Set(previous).add(draft.id));
    update({ slug });
  }
  function removeDraft() {
    if (!draft || !window.confirm("Discard this unsaved local draft? This cannot be undone.")) return;
    if (!store.discardLocal(draft)) { setError("This draft may already be saved. Reload to confirm its state."); return; }
    const next = drafts.filter(item => item.id !== draft.id);
    setSelected(next[0]?.id ?? null); setMode("edit"); setError(""); setHistory(null);
  }
  async function showHistory() {
    if (!draft || historyLoading) return;
    setHistoryLoading(true); setHistoryError("");
    try { setHistory({ id: draft.id, rows: await store.history(draft.id) }); }
    catch { setHistoryError("Revision history unavailable. Try again."); }
    finally { setHistoryLoading(false); }
  }
  if (store.denied) return <p role="alert">Administrator access is no longer available. Reload to check access.</p>;
  if (store.loading) return <p role="status">Loading private drafts…</p>;
  if (store.loadError) return <section><p role="alert">{store.loadError}</p><button type="button" onClick={store.retryLoad}>Retry loading drafts</button></section>;
  let preview: ReturnType<typeof previewPost> | undefined;
  let previewError = "";
  if (draft && mode === "preview") {
    try { preview = previewPost(draft); } catch (reason) { previewError = reason instanceof Error ? reason.message : "Invalid draft."; }
  }
  const matches = drafts.filter(item => (item.title + " " + item.category + " " + item.tags).toLowerCase().includes(search.toLowerCase().trim()));
  return <section className="studio-workspace" aria-label="Article workspace">
    {feedback && <div className={`studio-toast studio-toast-${feedback.kind}`} data-testid="studio-notification">
      <div role="status" aria-live="polite" aria-atomic="true"><strong>{feedback.kind === "success" ? "Success" : feedback.kind === "warning" ? "Action needed" : "Attention"}</strong><p>{feedback.message}</p></div>
      <button type="button" aria-label="Dismiss notification" onClick={() => setFeedback(null)}>×</button>
    </div>}
    <div className="studio-banner"><div><p className="eyebrow">{persistent ? "Phase 3B / Private drafts" : "Phase 3A / Local workspace"}</p><h2>Administrator access confirmed</h2>
      <p>{persistent ? "Saved drafts are private. Switching tabs preserves unsaved edits after a successful access recheck. Save manually or enable Autosave. Reloading, closing the page or losing access can discard unsaved edits. " + (publishing ? "Publication controls are available for saved text articles." : "Publishing is not enabled.")  : "Drafts are temporary and held in memory only. Switching tabs preserves edits after a successful access recheck. Reloading, closing the page or losing access discards them. No saving or publishing yet."}</p></div>
      <span className="studio-state" role="status">{persistent ? (publicationLocked ? "Publication request pending" : store.busy ? "Saving or loading…" : dirty ? "Unsaved changes" : drafts.length ? "All drafts saved" : "No saved drafts") : (drafts.length ? "Unsaved local drafts" : "No local drafts")}</span>
    </div>
    {import.meta.env.VITE_ENABLE_BLOG_PHOTOS === "true" && <div className="studio-photo-entry">
      <div><h3>Prepare photos</h3><p className="studio-hint">Compress a batch of photos, preview the JPEGs and download them. {localMediaUploadEnabled() ? "Private uploads are available in isolated local testing." : "No photo upload or article insertion in this preparation step."}</p></div>
      <a className="button secondary" href="#studio-photo-preparation">Open photo preparation</a>
    </div>}
    {draft && persistent && <section className="studio-command-bar" id="studio-save-publish" aria-label="Save and publish">
          {persistent && <div className="studio-save-panel"><h4>1. Save your draft</h4>
            <div className="studio-actions"><button className="button primary studio-save-button" type="button" disabled={editingLocked || !store.isDirty(draft) && !currentFailure || currentFailure?.kind === "conflict"} onClick={() => { void store.save(draft, true); setHistory(null); }}>Save draft</button>
              <label className="studio-autosave"><input type="checkbox" disabled={publicationLocked} checked={store.auto} onChange={event => store.setAuto(event.target.checked)}/> Autosave</label></div>
            <p className="studio-hint">{currentSaved ? "Saved revision " + currentSaved.revision + " / 100" : "Not saved yet"} · {store.auto ? "15-second idle autosave" : "Manual saving"}</p>
            <p className="studio-hint">Save any time, even with unfinished fields. Saving does not publish your article.</p>
            {currentFailure && <p role="alert" className="studio-error">{currentFailure.message}</p>}
            {(currentSaved || currentFailure?.kind === "conflict" || currentFailure?.kind === "unavailable") && <button type="button" disabled={editingLocked} onClick={() => { if (window.confirm("Reload latest saved draft and discard unsaved edits?")) { void store.reload(draft); setHistory(null); } }}>Reload saved version</button>}
          </div>}
          {publishing && currentSaved && <StudioPublicationPanel key={draft.id} draft={draft} revision={currentSaved.revision}
            dirty={store.isDirty(draft)} blocked={!!store.busy || !!currentFailure} onDenied={store.deny} onMutationLock={setPublicationLocked} onFeedback={notify} onReview={reviewFields}/>}
          {publishing && !currentSaved && <section className="studio-publication" aria-label="Publication controls">
            <h4>2. Publish article</h4>
            <PublicationChecklist issues={publicationIssues(draft)} onReview={reviewFields} />
            <p className="studio-hint">Save the draft first to enable publication.</p>
            <button className="button primary studio-publish-button" type="button" disabled>Publish</button>
          </section>}
    </section>}
    <div className="studio-grid">
      <aside className="studio-panel studio-library" aria-label="Draft library">
        <div className="studio-panel-heading"><h3>Articles</h3><button className="button primary" type="button" onClick={addDraft} disabled={drafts.length >= MAX_DRAFTS || editingLocked}>+ New draft</button></div>
        <label>Search drafts<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Title, category, tags" /></label>
        <p className="studio-hint">{matches.length} of {drafts.length} {persistent ? "private" : "local"} drafts</p>
        {matches.length ? <ul className="studio-draft-list">{matches.map(item => <li key={item.id}><button type="button" aria-current={selected === item.id ? "true" : undefined} disabled={publicationLocked} onClick={() => { setSelected(item.id); setMode("edit"); setError(""); setHistory(null); setHistoryError(""); }}><strong>{item.title || "Untitled draft"}</strong><span>{publishing ? "Working copy" : "Draft"} · {item.category || "Uncategorized"}{persistent && (store.isDirty(item) ? " · Unsaved" : " · Saved")}</span></button></li>)}</ul> : <p>No matching local drafts.</p>}
      </aside>
      <section className="studio-panel studio-canvas" aria-label="Article editor">
        {!draft ? <div className="studio-empty"><h3>Start writing</h3><p>Create a draft to compose text, format blocks and preview an article.</p><button className="button secondary" type="button" onClick={addDraft}>Create first draft</button></div> : <>
          <div className="studio-panel-heading"><h3>{mode === "edit" ? "Compose" : "Article preview"}</h3><div className="studio-actions" aria-label="Editor view">
            <button type="button" aria-pressed={mode === "edit"} onClick={() => setMode("edit")}>Edit</button>
            <button type="button" aria-pressed={mode === "preview"} onClick={() => setMode("preview")}>Preview</button>
          </div></div>
          {error && <p role="alert" className="studio-error">{error}</p>}
          {mode === "preview" ? <div className="studio-preview">
            {previewError ? <p role="alert" className="studio-error">{previewError}</p> : preview && <BlogArticle post={preview} posts={[]} preview privatePreview={preview.privateMedia ? {
              cover:preview.privateMedia.cover?<PrivateArticleImage key={preview.privateMedia.cover.assetId} image={preview.privateMedia.cover}/>:undefined,
              blocks:Object.fromEntries(Object.entries(preview.privateMedia.blocks).map(([index,images])=>[index,<div className="studio-article-gallery">{images.map(image=><PrivateArticleImage key={image.assetId} image={image}/>)}</div>]))
            }:undefined} />}
          </div> : <fieldset className="studio-edit-fields" disabled={editingLocked}>
            <p className="studio-hint">Fields marked * are required to publish, not to save a draft.</p>
            <label><span>Article title <span aria-hidden="true" className="studio-required">*</span></span><input aria-label="Article title" aria-required="true" aria-invalid={!!fieldErrors.title} aria-describedby={fieldErrors.title ? "studio-title-error" : undefined} className="studio-title-input" maxLength={240} value={draft.title} onChange={event => updateTitle(event.target.value)} placeholder="Give your article a title"/>{fieldErrors.title && <span id="studio-title-error" className="studio-field-error">Required for publication.</span>}</label>
            <label><span>Summary <span aria-hidden="true" className="studio-required">*</span></span><textarea aria-label="Summary" aria-required="true" aria-invalid={!!fieldErrors.description} aria-describedby={fieldErrors.description ? "studio-description-error" : undefined} rows={3} maxLength={2000} value={draft.description} onChange={event => update({ description: event.target.value })} placeholder="A short introduction"/>{fieldErrors.description && <span id="studio-description-error" className="studio-field-error">Required for publication.</span>}</label>
            <h4>Article content <span aria-hidden="true" className="studio-required">*</span></h4>
            <p className="studio-hint">Write at least one text block. Add more blocks or use Preview to review the article.</p>
            {fieldErrors.body && <p id="studio-body-error" className="studio-field-error studio-body-error">Article text is required for publication.</p>}
            {persistent && localMediaUploadEnabled() && <DraftMediaPicker key={draft.id} draft={draft} remaining={20-mediaReferenceCount(draft)}
              onChange={cover=>update({version:2,cover})}
              onAdd={block=>update({version:2,cover:draft.cover??null,blocks:[...draft.blocks,block]})}/>}
            {draft.blocks.map((block, index) => <BlockEditor key={block.id} block={block} index={index} count={draft.blocks.length} bodyMissing={!!fieldErrors.body}
              onChange={next => update({ blocks: draft.blocks.map(item => item.id === next.id ? next : item) })}
              onMove={direction => update({ blocks: moveBlock(draft.blocks, index, direction) })}
              onRemove={() => update({ blocks: draft.blocks.filter(item => item.id !== block.id) })}/>)}
            <div className="studio-add"><label>Block type<select value={kind} onChange={event => setKind(event.target.value as BlockKind)}>{kinds.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <button type="button" disabled={draft.blocks.length >= MAX_BLOCKS} onClick={() => update({ blocks: [...draft.blocks, newBlock(uid(), kind)] })}>+ Add block</button></div>
          </fieldset>}
        </>}
      </section>
      <aside className="studio-panel studio-settings" aria-label="Article settings"><h3>Article settings</h3>
        {!draft ? <p>Choose a local draft to edit its details.</p> : <>
          <fieldset className="studio-edit-fields" disabled={editingLocked}>{!publishing && <p className="studio-hint">Status: Draft · Not published</p>}
          <h4>Required for publication</h4>
          <label><span>URL slug <span aria-hidden="true" className="studio-required">*</span></span><input aria-label="URL slug" aria-required="true" aria-invalid={!!fieldErrors.slug} aria-describedby={fieldErrors.slug ? "studio-slug-error" : undefined} maxLength={160} value={draft.slug} onChange={event => updateSlug(event.target.value)} placeholder="article-slug"/>{fieldErrors.slug && <span id="studio-slug-error" className="studio-field-error">Required: use a valid article address.</span>}</label>
          <p className="studio-hint">The article address: /blog/{draft.slug || "article-slug"}/. Use lowercase Latin letters, numbers and hyphens. Keep the slug unchanged after publishing.</p>
          <button type="button" disabled={!slugFromTitle(draft.title)} onClick={() => updateSlug(slugFromTitle(draft.title))}>Generate slug from title</button>
          <label><span>Category <span aria-hidden="true" className="studio-required">*</span></span><input aria-label="Category" aria-required="true" aria-invalid={!!fieldErrors.category} aria-describedby={fieldErrors.category ? "studio-category-error" : undefined} maxLength={100} value={draft.category} onChange={event => update({ category: event.target.value })} placeholder="e.g. Technology"/>{fieldErrors.category && <span id="studio-category-error" className="studio-field-error">Required for publication.</span>}</label>
          <label><span>Public byline <span aria-hidden="true" className="studio-required">*</span></span><input aria-label="Public byline" aria-required="true" aria-invalid={!!fieldErrors.author} aria-describedby={fieldErrors.author ? "studio-author-error" : undefined} maxLength={160} value={draft.author} onChange={event => update({ author: event.target.value })} placeholder="Name shown to readers"/>{fieldErrors.author && <span id="studio-author-error" className="studio-field-error">Required for publication.</span>}</label>
          <h4>Optional details</h4>
          <label>Tags (comma separated)<input maxLength={2000} value={draft.tags} onChange={event => update({ tags: event.target.value })} placeholder="e.g. AI, Python"/></label>
          <p className="studio-hint">Optional: up to 20 tags.</p>
          <label>SEO title<input maxLength={240} value={draft.seoTitle} onChange={event => update({ seoTitle: event.target.value })} placeholder="Defaults to article title"/></label>
          <label>SEO description<textarea rows={3} maxLength={500} value={draft.seoDescription} onChange={event => update({ seoDescription: event.target.value })} placeholder="Defaults to article summary"/></label>
          </fieldset>
          {persistent && currentSaved && <section className="studio-history" aria-label="Revision history"><h4>Revision history</h4>
            <button type="button" disabled={historyLoading || editingLocked} onClick={() => void showHistory()}>Load revision history</button>
            {historyError && <p role="alert">{historyError}</p>}
            {history?.id === draft.id && <ul>{history.rows.map(item => <li key={item.revision}><span>Revision {item.revision} · {new Date(item.created_at).toLocaleString()}</span><button type="button" disabled={editingLocked || !!currentFailure || item.revision === currentSaved.revision} onClick={() => { if (window.confirm("Load this revision as unsaved edits? Save to create a new revision.")) { void store.restore(draft, item.revision); setMode("edit"); } }}>Restore revision {item.revision}</button></li>)}</ul>}
          </section>}
          <div className="studio-next"><strong>Coming next</strong><p>{persistent ? "Saved draft deletion is not enabled. Local media references are available only in isolated staging. History has a temporary storage cap." : "Database saving, categories, photos and publishing are not enabled in this phase."}</p></div>
          {!currentSaved && <button type="button" className="studio-discard" disabled={editingLocked || !!currentFailure && currentFailure.kind !== "invalid"} onClick={removeDraft}>Discard draft</button>}
        </>}
      </aside>
    </div>
    {draft && persistent && <a className="text-link studio-back-to-actions" href="#studio-save-publish">↑ Back to Save and Publish</a>}
    {import.meta.env.VITE_ENABLE_BLOG_PHOTOS === "true" && <Suspense fallback={<p role="status">Loading photo preparation…</p>}><StudioPhotoPanel /></Suspense>}
  </section>;
}
