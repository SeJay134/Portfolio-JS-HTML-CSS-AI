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

function AuctionLink({ auction }: { auction: Auction }) {
  const href = auctionWebsite(auction.website);
  return <div className="auction-link-cell">
    <strong>{auction.name}</strong>
    {href ? <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${auction.name} website (new tab)`}>Open website <span aria-hidden="true">↗</span></a> : <span>Website unavailable</span>}
  </div>;
}

function AuctionCategories({ value }: { value: string | null }) {
  const categories = (value ?? "").split(";").map(category => category.trim()).filter(Boolean);
  return categories.length ? <span className="auction-categories">{categories.map((category, index) => <span key={index}>{category}</span>)}</span> : <>—</>;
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
    {rows.length > 0 && <>
      <div className="auction-table-wrap" tabIndex={0} role="region" aria-label="Auction directory table"><table className="auction-table">
        <thead><tr><th scope="col">Auction / Website</th><th scope="col">Location / Address</th><th scope="col">Distance</th><th scope="col">Category</th><th scope="col">Buyer’s Premium</th><th scope="col">Description</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <th scope="row"><AuctionLink auction={row} /></th>
          <td>{row.location ?? "—"}{row.address && <span className="auction-address">{row.address}</span>}</td>
          <td>{row.distance ?? "—"}</td><td><AuctionCategories value={row.category} /></td>
          <td>{row.buyer_premium ?? "—"}</td><td>{row.description || "—"}</td>
        </tr>)}</tbody>
      </table></div>
      <ul className="auction-mobile-list" aria-label="Approved auctions">{rows.map(row => <li key={row.id} className="auction-mobile-card">
        <AuctionLink auction={row} />
        <p className="auction-mobile-location">{row.location ?? "Location varies"}{row.distance && <span> · {row.distance}</span>}</p>
        {row.address && <p className="auction-address">{row.address}</p>}
        <AuctionCategories value={row.category} />
        <p className="auction-mobile-fee"><strong>Buyer’s Premium:</strong> {row.buyer_premium ?? "Check sale terms"}</p>
        {row.description && <p className="auction-mobile-description">{row.description}</p>}
      </li>)}</ul>
    </>}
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
