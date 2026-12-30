import React, { useEffect, useRef, useState } from "react";
import type { Universe } from "../../ai-universe/core/mount.js";
import { covers, projects, routes } from "../../ai-universe/interactions/projects.js";

const topics: Record<string, string> = {
  AI: "AI", WEB: "Web", AGENTS: "AI agents", APPS: "Apps",
  PYTHON: "Python", RAG: "RAG", AUTOMATION: "Automation",
};

export function UniverseHero({ covered, chatOpen, onChat }: { covered: boolean; chatOpen: boolean; onChat: () => void }) {
  const map = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const openChat = useRef(onChat);
  const [expanded, setExpanded] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Universe | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  const [paused, setPaused] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [optIn, setOptIn] = useState(false);
  useEffect(() => { openChat.current = onChat; }, [onChat]);
  useEffect(() => {
    if (!chatOpen) scene.current?.select(null);
  }, [chatOpen]);
  useEffect(() => {
    if (!topic || topic === "AI") return;
    const sheet = panel.current;
    sheet?.showModal();
    return () => sheet?.close();
  }, [topic]);
  useEffect(() => {
    if (!expanded) return;
    const exit = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !panel.current?.open) setExpanded(false);
    };
    const sync = () => { if (!document.fullscreenElement) setExpanded(false); };
    window.addEventListener("keydown", exit);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      window.removeEventListener("keydown", exit);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, [expanded]);
  function resizeMap() {
    if (expanded) {
      if (document.fullscreenElement) void document.exitFullscreen();
    } else {
      void map.current?.requestFullscreen?.().catch(() => {});
    }
    setExpanded(!expanded);
  }
  useEffect(() => {
    scene.current?.setCovered(covered);
  }, [covered, state]);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    if (!optIn && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let alive = true;
    async function start(element: HTMLDivElement) {
      try {
        const { mountUniverse } = await import("../../ai-universe/core/mount.js");
        if (!alive) return;
        const api = await mountUniverse(element, {
          embedded: true,
          onMotionChange: value => { if (alive) setPaused(value); },
          onSelectionChange: value => {
            if (!alive) return;
            setTopic(value);
            if (value === "AI") {
              if (document.fullscreenElement === map.current && map.current) void document.exitFullscreen();
              setExpanded(false);
              openChat.current();
            }
          },
        });
        if (!alive) return api.dispose();
        scene.current = api;
        setState("ready");
      } catch {
        if (alive) setState("fallback");
      }
    }
    // Deep links may land several sections below the map. Wait for visibility
    // before fetching Three.js or allocating a WebGL context.
    let observer: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window && !optIn) {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || !alive) return;
        observer?.disconnect();
        void start(entry.target as HTMLDivElement);
      });
      observer.observe(node);
    } else {
      void start(node);
    }
    return () => {
      observer?.disconnect();
      alive = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [optIn]);
  const keys = topic ? routes[topic] ?? ["assistant"] : [];
  return (
    <div ref={map} className={"hero-visual universe-hero" + (expanded ? " map-expanded" : "")}
      role="group" aria-label="Interactive project map" data-version="0.15.0">
      <div className="universe-stage" ref={host} aria-hidden="true">
        {state === "loading" && <span className="quiet-core">AI</span>}
        {state === "fallback" && <img src="/images/portrait.webp" alt="" />}
      </div>
      {state === "loading" && !optIn && <button type="button" className="load-map" onClick={() => setOptIn(true)}>Load interactive map</button>}
      {state === "ready" && <>
        <div className="outer-splinters" aria-hidden="true" data-still={paused || covered}>
          <i /><i /><i /><i /><i />
        </div>
        <div className="universe-tools">
          <label className="planet-picker">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="11" ry="3.4" transform="rotate(-32 12 12)"/>
            </svg>
            <select aria-label="Explore by planet" value={topic ?? ""}
              onChange={e => scene.current?.select(e.target.value || null)}>
              <option value="">Explore planets</option>
              {Object.entries(topics).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <button type="button" aria-label={paused ? "Resume" : "Pause"} onClick={() => scene.current?.toggleMotion()}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d={paused ? "M5 2L18 10L5 18Z" : "M4 3h4v14H4zM12 3h4v14h-4z"} />
            </svg>
          </button>
          <button type="button" aria-label={expanded ? "Exit fullscreen" : "Fullscreen"} onClick={resizeMap}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d={expanded ? "M2 7h5V2M13 2v5h5M2 13h5v5M13 18v-5h5" : "M2 8V2h6M12 2h6v6M2 12v6h6M12 18h6v-6"}/>
            </svg>
          </button>
        </div>
        <dialog className="planet-sheet" ref={panel} aria-labelledby="planet-title"
          onCancel={e => { e.preventDefault(); scene.current?.select(null); }}
          onClick={e => { if (e.target === e.currentTarget) scene.current?.select(null); }}>
          <div className="planet-content">
            <header>
              <h2 id="planet-title">{topic && topics[topic]} projects</h2>
              <button type="button" onClick={() => scene.current?.select(null)}>← Orbit</button>
            </header>
            {topic !== "AI" && keys.map(key => (
              <a className="planet-card" key={key} href={"https://github.com/SeJay134/" + projects[key][0]}
                target="_blank" rel="noopener noreferrer">
                <img src={"/images/" + covers[key][0] + ".webp"} alt="" />
                <strong>{projects[key][1]}</strong>
                <span>{projects[key][2]}</span>
                <small>{covers[key][1]} · GitHub ↗</small>
              </a>
            ))}
          </div>
        </dialog>
      </>}
    </div>
  );
}
