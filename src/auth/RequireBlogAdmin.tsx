import React, { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { isBlogAdminEnabled, resolveBlogAdmin } from "./blogAdmin";

export function RequireBlogAdmin({ children }: { children: ReactNode }) {
  const { status, user, signOut, authRevision } = useAuth();
  const enabled = isBlogAdminEnabled();
  const [attempt, setAttempt] = useState(0);
  const [pageSuspended, setPageSuspended] = useState(false);
  const [decision, setDecision] = useState<{ user: typeof user; revision: number; attempt: number; allowed: boolean } | null>(null);
  // Never retain approval across logout, account changes or a disabled gate.
  const userId = user?.id;
  useEffect(() => {
    setDecision(previous => enabled && status === "authenticated" && previous?.user?.id === userId ? previous : null);
  }, [enabled, status, userId]);
  useEffect(() => {
    if (!enabled || status !== "authenticated" || !user?.id || pageSuspended) return;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => {
      controller.abort();
      if (active) setDecision({ user, revision: authRevision, attempt, allowed: false });
    }, 8000);
    void resolveBlogAdmin(controller.signal).then((allowed) => {
      if (active && !controller.signal.aborted) setDecision({ user, revision: authRevision, attempt, allowed });
    }).catch(() => {
      if (active) setDecision({ user, revision: authRevision, attempt, allowed: false });
    }).finally(() => window.clearTimeout(timer));
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [enabled, status, user, authRevision, attempt, pageSuspended]);
  useEffect(() => {
    if (!enabled || status !== "authenticated") return;
    const refresh = () => { setAttempt((value) => value + 1); };
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) { setPageSuspended(false); refresh(); }
    };
    const onHide = () => { setPageSuspended(true); refresh(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("pagehide", onHide);
    };
  }, [enabled, status]);

  if (!enabled || status === "unavailable") return <p role="status">Blog Studio is not available yet.</p>;
  if (status === "loading") return <p role="status">Checking sign-in…</p>;
  if (status !== "authenticated" || !user?.id) return <><p>Sign in with Google to request administrator access.</p><GoogleLoginButton /></>;
  const checking = pageSuspended || decision?.user !== user || decision.revision !== authRevision || decision.attempt !== attempt;
  const previouslyAllowed = decision?.allowed === true && decision.user?.id === user.id;
  if (checking && !previouslyAllowed) return <p role="status">Checking administrator access…</p>;
  if (!checking && !decision?.allowed) return <>
    <p role="alert">Administrator access is not available for this account.</p>
    <button className="button secondary" type="button" onClick={() => { setDecision(null); setAttempt((value) => value + 1); }}>Retry access check</button>
    <button className="button secondary" type="button" onClick={() => { void signOut().catch(() => { setDecision(null); }); }}>Log out</button>
  </>;
  // Keep the same authorized workspace mounted while checking the SAME account.
  // Hide it from view and interaction until the server confirms access again.
  // A denial, timeout, logout or account switch still unmounts private state.
  return <>
    {checking && <p role="status">Checking administrator access…</p>}
    <div key={user.id} hidden={checking} inert={checking} style={checking ? { display: "none" } : undefined}>{children}</div>
  </>;
}
