import React, { useEffect, useRef, useState } from "react";
import type { Universe } from "../../ai-universe/core/mount.js";
import { projects, routes } from "../../ai-universe/interactions/projects.js";

const topics: Record<string, string> = {
  AI: "AI", WEB: "Web", AGENTS: "AI agents", APPS: "Apps",
  PYTHON: "Python", RAG: "RAG", AUTOMATION: "Automation",
};

export function UniverseHero({ covered, onChat }: { covered: boolean; onChat?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Universe | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  const [paused, setPaused] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [optIn, setOptIn] = useState(false);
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
          onSelectionChange: value => { if (alive) setTopic(value); },
        });
        if (!alive) return api.dispose();
        scene.current = api;
        setState("ready");
      } catch {
        if (alive) setState("fallback");
      }
    }
    void start(node);
    return () => {
      alive = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [optIn]);
  const keys = topic ? routes[topic] ?? ["assistant"] : [];
  return (
    <div className="hero-visual universe-hero" role="group" aria-label="Interactive project map"
      onKeyDown={e => { if (topic && e.key === "Escape") scene.current?.select(null); }}>
      <div className="universe-stage" ref={host} aria-hidden="true">
        {state === "loading" && <span className="quiet-core">AI</span>}
        {state === "fallback" && <img src="/images/portrait.webp" alt="" />}
      </div>
      {state === "loading" && !optIn && <button type="button" className="load-map" onClick={() => setOptIn(true)}>Load interactive map</button>}
      {state === "ready" && <>
        <div className="universe-tools">
          <select aria-label="Explore by planet" value={topic ?? ""}
            onChange={e => scene.current?.select(e.target.value || null)}>
            <option value="">Explore planets</option>
            {Object.entries(topics).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button type="button" onClick={() => scene.current?.toggleMotion()}>
            {paused ? "Resume" : "Pause"}
          </button>
        </div>
        <div className="universe-links" aria-live="polite">
          {topic && <>
            <button type="button" onClick={() => scene.current?.select(null)}>← Orbit</button>
            {topic === "AI" && onChat && <button type="button" onClick={onChat}>Ask AI</button>}
            {keys.map(key => <a key={key} href={"https://github.com/SeJay134/" + projects[key][0]}
              target="_blank" rel="noopener noreferrer">{projects[key][1]} ↗</a>)}
          </>}
        </div>
      </>}
    </div>
  );
}
