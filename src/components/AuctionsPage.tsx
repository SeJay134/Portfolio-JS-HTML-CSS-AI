import React, { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { AccountMenu } from "../auth/AccountMenu";
import { GoogleLoginButton } from "../auth/GoogleLoginButton";
import { getSupabase } from "../lib/supabase";
import { useTheme } from "../hooks/useTheme";
import { Drawer } from "./Drawer";
import { Icon } from "./Icon";
import { CargoCalculator } from "./CargoCalculator";

type Auction = { id: string; name: string; website: string; description: string; location: string | null; address: string | null; distance: string | null; category: string | null; buyer_premium: string | null };
type Directory = { state: "loading" | "denied" | "error" } | { state: "ready"; rows: Auction[] };

export function auctionWebsite(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function AuctionDirectory({ userId }: { userId: string }) {
  const [directory, setDirectory] = useState<Directory>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  useEffect(() => {
    const client = getSupabase();
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        if (!client) throw new Error("Unavailable");
        const access = await client.from("auction_access").select("user_id").eq("user_id", userId).abortSignal(controller.signal).maybeSingle();
        if (!active) return;
        if (access.error) throw access.error;
        if (!access.data) { setDirectory({ state: "denied" }); return; }
        const result = await client.from("auctions").select("id,name,website,description,location,address,distance,category,buyer_premium").order("name").abortSignal(controller.signal);
        if (!active) return;
        if (result.error) throw result.error;
        setDirectory({ state: "ready", rows: result.data ?? [] });
      } catch { if (active) setDirectory({ state: "error" }); }
    }
    void load();
    return () => { active = false; controller.abort(); };
  }, [userId, attempt]);
  useEffect(() => {
    const refresh = () => { setDirectory({ state: "loading" }); setAttempt(n => n + 1); };
    const show = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", show);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("pageshow", show); };
  }, []);
  if (directory.state === "loading") return <p role="status">Checking access…</p>;
  if (directory.state === "denied") return <p role="alert">This private directory is not available for your account.</p>;
  if (directory.state === "error") return <><p role="alert">The directory could not be loaded.</p><button className="button secondary" onClick={() => { setDirectory({ state: "loading" }); setAttempt(n => n + 1); }}>Retry</button></>;
  if (directory.state !== "ready") return null;
  const term = search.trim().toLowerCase();
  const rows = directory.rows.filter(row => [row.name, row.description, row.location ?? "", row.address ?? "", row.category ?? "", row.buyer_premium ?? "", row.distance ?? ""].some(value => value.toLowerCase().includes(term)));
  return <>
    <label className="auction-search">Search auctions<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, location or category" /></label>
    <p role="status">{rows.length} of {directory.rows.length} approved auctions</p>
    <p className="auction-note">Distances are approximate driving miles from central Charlotte, NC. Confirm pickup address, buyer’s premium and additional fees in each auction’s terms before bidding. A dash means details are not verified or vary by sale.</p>
    <div className="auction-table-wrap" tabIndex={0} role="region" aria-label="Auction directory table"><table className="auction-table">
      <thead><tr><th scope="col">Auction</th><th scope="col">Location</th><th scope="col">Address</th><th scope="col">Distance</th><th scope="col">Category</th><th scope="col">Buyer’s Premium</th><th scope="col">Description</th><th scope="col">Website</th></tr></thead>
      <tbody>{rows.map(row => { const href = auctionWebsite(row.website); return <tr key={row.id}><th scope="row">{row.name}</th><td>{row.location ?? "—"}</td><td>{row.address ?? "—"}</td><td>{row.distance ?? "—"}</td><td>{row.category ?? "—"}</td><td>{row.buyer_premium ?? "—"}</td><td>{row.description || "—"}</td><td>{href ? <a href={href} target="_blank" rel="noopener noreferrer">Open website <span aria-hidden="true">↗</span></a> : "Unavailable"}</td></tr>; })}</tbody>
    </table></div>
    {rows.length === 0 && <p>{directory.rows.length ? "No matching auctions." : "No approved auctions yet."}</p>}
    <CargoCalculator />
  </>;
}

export function AuctionsPage() {
  const { status, user, authRevision } = useAuth();
  const { theme, selectTheme } = useTheme();
  const [menu, setMenu] = useState(false);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><div className="header-inner">
      <a className="wordmark" href="/" aria-label="Portfolio home">SP<span>.</span></a>
      <div className="header-actions">
        <button className="menu-button" onClick={() => setMenu(true)} aria-expanded={menu} aria-controls="navigation-drawer"><Icon name="menu" /><span>Menu</span></button>
        <label className="sr-only" htmlFor="auctions-theme">Color theme</label>
        <select id="auctions-theme" value={theme} onChange={event => selectTheme(event.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select>
        <AccountMenu />
      </div>
    </div></header>
    <Drawer open={menu} onClose={() => setMenu(false)} sectionHrefPrefix="/" activePage="auctions" />
    <main id="main" tabIndex={-1} className="section blog-main auctions-main">
      <a className="text-link" href="/">← Back to portfolio</a>
      <div className="blog-intro"><p className="eyebrow">Private workspace · eBay reselling</p><h1>Auctions</h1><p>Approved auction directory</p></div>
      <section className="blog-empty" aria-label="Auction directory">
        {status === "loading" ? <p role="status">Checking sign-in…</p> : status === "unavailable" ? <p role="alert">Google sign-in is not configured.</p> : status !== "authenticated" || !user ? <><p>Sign in with Google to access your private directory.</p><GoogleLoginButton /></> : <AuctionDirectory key={user.id + ":" + authRevision} userId={user.id} />}
      </section>
    </main>
  </>;
}
