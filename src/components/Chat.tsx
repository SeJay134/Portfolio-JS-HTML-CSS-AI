import { useAuth } from "../auth/AuthProvider";
import { isGoogleAuthEnabled } from "../lib/supabase";
import React from "react";
import "../chat.css";
import { containModalFocus } from "../lib/dialog";
import { useEffect, useReducer, useRef, useState } from "react";
import { ApiError, readiness, requestAnswer, type Source } from "../lib/api";
import { Icon } from "./Icon";
import { AiNetworkMark } from "./AiNetworkMark";
import {
  ASSISTANT_STATUS_LABELS,
  assistantStatus,
  assistantStatusReducer,
  initialAssistantState,
  requestFailureStatus,
} from "../lib/chatStatus";
interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
}
export default function Chat({
  initialDraft = "",
  open,
  onClose,
  onOpenMenu,
}: {
  initialDraft?: string;
  open: boolean;
  onClose: () => void;
  onOpenMenu: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState(initialDraft);
  const { status, signInWithGoogle } = useAuth();
  const needsLogin = isGoogleAuthEnabled() && status !== "authenticated";
  const [loginNote, setLoginNote] = useState("");
  const [connecting, setConnecting] = useState(false);
  async function login() {
    if (connecting || status === "loading") return;
    setConnecting(true);
    try {
      sessionStorage.setItem("portfolio.chat.return.v1", JSON.stringify({
        text: draft, until: Date.now() + 15 * 60_000
      }));
      await signInWithGoogle();
    } catch {
      setConnecting(false);
      setLoginNote("Could not start sign-in. Check browser storage and try again.");
      try { sessionStorage.removeItem("portfolio.chat.return.v1"); } catch { /* unavailable */ }
    }
  }
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!pending) return;
    document.body.dataset.thinking = "true";
    return () => { delete document.body.dataset.thinking; };
  }, [pending]);
  const [error, setError] = useState("");
  const [lastText, setLastText] = useState("");
  const [statusState, dispatchStatus] = useReducer(assistantStatusReducer, initialAssistantState);
  const [unread, setUnread] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const counter = useRef(0),
    nearBottom = useRef(true),
    historyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null),
    panel = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  useEffect(() => {
    const dialog = panel.current!;
    const media = window.matchMedia("(max-width: 600px)");
    function sync() {
      if (dialog.open) dialog.close();
      if (open) {
        // Non-modal on mobile so the persistent Ask AI tab stays usable.
        dialog.show();
      }
    }
    sync();
    media.addEventListener("change", sync);
    if (open && !window.matchMedia("(max-width: 600px)").matches) inputRef.current?.focus({preventScroll:true});
    return () => {
      media.removeEventListener("change", sync);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    dispatchStatus({ type: "check" });
    // Reopening the dialog should not retain an unrelated earlier error.
    if (!busy.current) setError("");
    const c = new AbortController();
    let active = true;
    const timer = setTimeout(() => {
      if (active) dispatchStatus({ type: "ready", ready: false });
      c.abort();
    }, 5000);
    readiness(c.signal)
      .then((ready) => {
        if (active && !c.signal.aborted)
          dispatchStatus({ type: "ready", ready });
      })
      .catch(() => {
        if (active && !c.signal.aborted)
          dispatchStatus({ type: "ready", ready: false });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      c.abort();
      clearTimeout(timer);
    };
  }, [open]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!messages.length && historyRef.current) historyRef.current.scrollTop = 0;
    else if (nearBottom.current && historyRef.current)
      historyRef.current.scrollTop = historyRef.current.scrollHeight;
    else if (messages.length) setUnread(true);
  }, [messages, pending]);
  async function send(text: string, retry = false) {
    const clean = text.trim();
    if (!clean || [...clean].length > 300 || busy.current) return;
    if (needsLogin) {
      setDraft(clean);
      setLoginNote("Sign in to send your question. Your draft will be here when you return.");
      return;
    }
    busy.current = true;
    setPending(true);
    dispatchStatus({ type: "request-start" });
    setError("");
    setLastText(clean);
    if (!retry)
      setMessages((m) => [
        ...m,
        { id: ++counter.current, role: "user", text: clean },
      ]);
    setDraft("");
    const c = new AbortController();
    controller.current = c;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      c.abort();
    }, 135000);
    try {
      const result = await requestAnswer(clean, c.signal);
      if (c.signal.aborted) throw new DOMException("Request aborted", "AbortError");
      setMessages((m) => [
        ...m,
        {
          id: ++counter.current,
          role: "assistant",
          text: result.reply,
          sources: result.sources,
        },
      ]);
      dispatchStatus({ type: "request-success" });
    } catch (e) {
      const outcome = c.signal.aborted && !timedOut
        ? "cancelled"
        : requestFailureStatus(e, timedOut);
      if (outcome === "cancelled")
        dispatchStatus({ type: "request-cancelled" });
      else
        dispatchStatus({ type: "request-failure", status: outcome });
      setDraft(clean);
      setError(
        c.signal.aborted
          ? timedOut
            ? "The request timed out. Your message is saved below."
            : "Request stopped. Your message is saved below."
          : e instanceof ApiError
            ? e.message
            : "Cannot reach the assistant. Your message is saved. You can also use Contact.",
      );
    } finally {
      clearTimeout(timeout);
      controller.current = null;
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <dialog
      ref={panel}
      className="chat-panel"
      onKeyDown={containModalFocus}
      id="mobile-ai-panel"
      aria-label="Ask about Sergei"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header className="chat-heading">
        <div className="assistant-mark">
          <AiNetworkMark />
        </div>
        <div>
          <h2 id="chat-title">Ask AI</h2>
          <p aria-live="polite">{needsLogin ? (status === "loading" ? "Checking your session…" : "Sign in to ask a question") : ASSISTANT_STATUS_LABELS[assistantStatus(statusState)]}</p>
        </div>
        <button
          className="icon-button chat-menu-button"
          type="button"
          onClick={onOpenMenu}
          aria-label="Menu"
        >
          <Icon name="menu" />
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={onClose}
          aria-label="Close chat"
        >
          <Icon name="close" />
        </button>
      </header>
      <div
        className="chat-history"
        ref={historyRef}
        role="log"
        aria-label="Conversation"
        aria-live="polite"
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 64;
          if (nearBottom.current) setUnread(false);
        }}
      >
        {!messages.length && (
          <div className="chat-welcome">
            <p className="eyebrow">A little help exploring</p>
            <h3>
              What would you
              <br />
              like to know?
            </h3>
            <p>
              Ask about projects, skills, or experience. Each answer uses portfolio sources.
            </p>
            <div className="suggestions">
              {[
                "What projects has Sergei built?",
                "What is his Python experience?",
                "How can I contact Sergei?",
              ].map((q) => (
                <button key={q} onClick={() => void send(q)}>
                  {q} <Icon name="arrow" size={14} />
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`message ${m.role}`}>
            <span className="message-author">
              {m.role === "user" ? "You" : "Assistant"}
            </span>
            <p>{m.text}</p>
            {m.sources?.length ? (
              <ul className="chat-sources">
                {m.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.title} ↗
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
        {pending && (
          <p className="pending-text" role="status">
            Looking through portfolio evidence…
          </p>
        )}
      </div>
      {unread && (
        <button
          className="text-button"
          onClick={() => {
            historyRef.current?.scrollTo({
              top: historyRef.current.scrollHeight,
            });
            nearBottom.current = true;
            setUnread(false);
          }}
        >
          New response ↓
        </button>
      )}
      {error && (
        <div className="chat-error" role="alert">
          <p>{error}</p>
          <button
            className="text-button"
            disabled={pending}
            onClick={() => void send(lastText, true)}
          >
            Retry
          </button>
          <a href="#Connect" onClick={onClose}>
            Contact
          </a>
        </div>
      )}
      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Your question
        </label>
        {needsLogin && loginNote && <small role="status">{loginNote}</small>}
        <textarea
          ref={inputRef}
          id="chat-input"
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about projects or experience…"
          disabled={pending}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void send(draft);
            }
          }}
        />
        <div className="composer-actions">
          <span>{[...draft].length}/300</span>
          {needsLogin ? (
            <button type="button" className="button small primary" disabled={connecting || status === "loading"} onClick={login}>
              {connecting ? "Connecting…" : "Continue with Google"}
            </button>
          ) : pending ? (
            <button
              type="button"
              className="button small"
              key="stop"
              onClick={(e) => { e.preventDefault(); controller.current?.abort(); }}
            >
              Stop
            </button>
          ) : (
            <button
              key="send"
              type="submit"
              className="button small primary"
              disabled={!draft.trim() || [...draft].length > 300}
            >
              Send <Icon name="send" size={16} />
            </button>
          )}
        </div>
      </form>
      <div className="chat-footnote">
        <span>AI can make mistakes. Verify important details.</span>
        <button
          className="text-button"
          disabled={pending}
          onClick={() => {
            setMessages([]);
            setDraft("");
            setError("");
            setLastText("");
          }}
        >
          Clear chat
        </button>
      </div>
    </dialog>
  );
}
