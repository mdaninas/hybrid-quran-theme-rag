import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SESSION_GRAPH_KEY } from "../constants";
import { CURRENT_KEY, historyStorage, readHistory, saveHistory } from "../history";
import { scrollBehavior } from "../motion";
import { emptyEvidence, normalizeEvidence, readMessages, readStorage, saveEvidence, writeStorage } from "../session";
import { useMediaQuery } from "../useMediaQuery";
import Chat from "./Chat";
import ErrorBoundary from "./ErrorBoundary";
import { CloseIcon, ExpandIcon, Logo, MenuIcon, PlusIcon } from "./Icons";
import Sidebar from "./Sidebar";
import ThemeMap from "./ThemeMap";
import { VerseCard, VerseList } from "./Verses";

const lastEvidence = (messages) => messages.findLast((message) => message.role === "assistant")?.evidence || emptyEvidence();

/** Opens the tab's current conversation, or a new one; earlier single-conversation sessions are kept. */
function openHistory(storageName, startNew) {
  let conversations = readHistory(storageName);
  const earlier = conversations.length ? [] : readMessages();
  if (earlier.length) conversations = [{ id: crypto.randomUUID(), updatedAt: Date.now(), messages: earlier }];
  const id = earlier.length ? conversations[0].id : readStorage(CURRENT_KEY, null);
  const current = !startNew && conversations.find((item) => item.id === id);
  return { conversations, current: current || { id: crypto.randomUUID(), messages: [] } };
}

export default function Layout({ firstQuestion, profile, onLogout }) {
  const [storageName] = useState(historyStorage);
  const [history, setHistory] = useState(() => openHistory(storageName, Boolean(firstQuestion)));
  const { conversations, current } = history;
  const [evidence, setEvidence] = useState(() => {
    const saved = normalizeEvidence(readStorage(SESSION_GRAPH_KEY, emptyEvidence()));
    return current.messages.length && saved.sources.length ? saved : lastEvidence(current.messages);
  });
  const [connection, setConnection] = useState("connecting");
  const [busy, setBusy] = useState(false);
  const [selectedVerseId, setSelectedVerseId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [deleted, setDeleted] = useState(null);
  const compact = useMediaQuery("(max-width: 1240px)");
  const narrow = useMediaQuery("(max-width: 900px)");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const overlayRef = useRef(null);
  const openerRef = useRef(null);
  const { graphs, sources } = evidence;
  const hasSources = sources.length > 0;
  const menu = compact && menuOpen;
  const sheet = narrow && sheetOpen && hasSources;
  const mapOpen = expanded && hasSources;
  const verseId = sources.some((source) => source.id_surah_ayat === selectedVerseId) ? selectedVerseId : sources[0]?.id_surah_ayat;

  useEffect(() => { writeStorage(CURRENT_KEY, current.id); }, [current.id]);
  const saveMessages = useCallback((id, messages) => {
    if (!messages.length) return true;
    const stored = readHistory(storageName);
    const known = stored.find((item) => item.id === id);
    // Reopening a conversation must not move it to the top.
    if (known?.messages.length === messages.length && known.messages.at(-1).id === messages.at(-1).id) return true;
    const updated = { id, updatedAt: Date.now(), messages };
    setHistory((state) => ({ ...state, conversations: [updated, ...state.conversations.filter((item) => item.id !== id)] }));
    return saveHistory([updated, ...stored.filter((item) => item.id !== id)], storageName);
  }, [storageName]);
  const updateEvidence = useCallback((next) => { setEvidence(next); setSelectedVerseId(null); setShowAll(false); setSheetOpen(false); setExpanded(false); }, []);
  const show = useCallback((conversation) => {
    setHistory((state) => ({ ...state, current: conversation }));
    const next = lastEvidence(conversation.messages);
    updateEvidence(next); saveEvidence(next);
    setMenuOpen(false);
  }, [updateEvidence]);
  const startNew = useCallback(() => show({ id: crypto.randomUUID(), messages: [] }), [show]);
  const remove = (id) => {
    const item = conversations.find((c) => c.id === id);
    const rest = conversations.filter((c) => c.id !== id);
    setHistory((state) => ({ ...state, conversations: rest }));
    saveHistory(rest, storageName);
    setDeleted(item);
    if (id === current.id) startNew();
  };
  const restore = () => {
    const next = [...conversations, deleted];
    setHistory((state) => ({ ...state, conversations: next }));
    saveHistory(next, storageName);
    setDeleted(null);
  };
  useEffect(() => {
    if (!deleted) return undefined;
    const timer = window.setTimeout(() => setDeleted(null), 8000);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  const changeBusy = useCallback((next) => { setBusy(next); if (next) setDeleted(null); }, []);
  const openSources = useCallback((next, view) => {
    if (next) { setEvidence(next); saveEvidence(next); }
    if (narrow) openerRef.current = document.activeElement;
    setShowAll(view === "verses"); setSheetOpen(true);
  }, [narrow]);
  const openVerse = useCallback((id, next) => {
    openSources(next, narrow ? "verses" : "map");
    setSelectedVerseId(id);
  }, [narrow, openSources]);
  const overlay = mapOpen || menu || sheet;
  const closeOverlay = useCallback(() => {
    if (mapOpen) setExpanded(false);
    else { setMenuOpen(false); setSheetOpen(false); }
  }, [mapOpen]);
  useEffect(() => {
    if (showAll && selectedVerseId) document.getElementById(`source-${selectedVerseId}`)?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }, [selectedVerseId, showAll, sheet]);
  useEffect(() => {
    if (!overlay) {
      // The page behind is focusable again only after the overlay is gone.
      openerRef.current?.focus?.();
      openerRef.current = null;
      return undefined;
    }
    overlayRef.current?.focus();
    const onKey = (event) => { if (event.key === "Escape") closeOverlay(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, closeOverlay]);

  const conversation = useMemo(() => ({ id: current.id, messages: current.messages }), [current]);
  const panel = narrow ? sheet : hasSources || busy;
  const map = graphs.length ? <ErrorBoundary message="Peta belum berhasil dimuat. Anda tetap dapat membaca jawaban dan tab Ayat."><ThemeMap graphs={graphs} onSelectVerse={setSelectedVerseId} selectedVerseId={verseId}
    tools={!narrow && <button aria-label={mapOpen ? "Kecilkan panel peta" : "Buka peta penuh"} onClick={(event) => { if (!mapOpen) openerRef.current = event.currentTarget; setExpanded(!mapOpen); }} type="button">{mapOpen ? <CloseIcon size={18} /> : <ExpandIcon size={18} />}</button>} /></ErrorBoundary>
    : <p className="panel-wait">Peta belum tersedia untuk jawaban ini.</p>;
  const sidebar = <Sidebar busy={busy} conversations={conversations} currentId={current.id} onClose={menu ? closeOverlay : undefined} onDelete={remove} onLogout={onLogout} onNew={startNew}
    onOpen={(id) => { if (id === current.id) setMenuOpen(false); else show(conversations.find((item) => item.id === id)); }} profile={profile} />;

  return <div className={`app${panel && !narrow ? " has-panel" : ""}`}>
    <a className="skip-link" href="#percakapan">Lewati ke percakapan</a>
    {!compact && <aside className="sidebar">{sidebar}</aside>}
    <main className="chat-card" id="percakapan" inert={overlay} tabIndex={-1}>
      {compact && <div className="app-bar">
        <button aria-label="Buka riwayat" className="icon-button" onClick={(event) => { openerRef.current = event.currentTarget; setMenuOpen(true); }} type="button"><MenuIcon size={22} /></button>
        <Logo size={24} /><strong>Ruang Jelajah</strong>
        <button aria-label="Pertanyaan baru" className="icon-button" disabled={busy || !conversations.some((item) => item.id === current.id)} onClick={startNew} type="button"><PlusIcon size={22} /></button>
      </div>}
      <span className="visually-hidden" role="status">{connection === "connected" ? "Terhubung" : connection === "connecting" ? "Menghubungkan" : "Terputus"}</span>
      <Chat conversation={conversation} firstQuestion={firstQuestion} onBusyChange={changeBusy} onConnectionChange={setConnection} onMessagesChange={saveMessages} onOpenSources={openSources}
        onSelectVerse={openVerse} onUpdateEvidence={updateEvidence} profile={profile} selectedVerseId={verseId} />
      {deleted && <div className="toast" role="status">Percakapan dihapus.<button onClick={restore} type="button">Urungkan</button></div>}
    </main>
    {(menu || sheet) && <div className="backdrop" onClick={closeOverlay} />}
    {menu && <aside aria-label="Riwayat" aria-modal="true" className="sidebar drawer" ref={overlayRef} role="dialog" tabIndex={-1}>{sidebar}</aside>}
    {panel && <section aria-label="Sumber jawaban" aria-modal={sheet || undefined} className={`sources${showAll ? " is-list" : ""}`} ref={sheet ? overlayRef : undefined} role={sheet ? "dialog" : undefined} tabIndex={sheet ? -1 : undefined}>
      {sheet && <div className="sheet-head"><div aria-label="Tampilan sumber" className="segments" role="group">
        <button aria-pressed={!showAll} onClick={() => setShowAll(false)} type="button">Peta tema</button>
        <button aria-pressed={showAll} onClick={() => setShowAll(true)} type="button">{sources.length} ayat</button></div>
        <button aria-label="Tutup sumber" className="icon-button" onClick={closeOverlay} type="button"><CloseIcon size={22} /></button></div>}
      {!hasSources ? <div className="card panel-wait"><p>Peta dan ayat akan muncul di sini begitu sumbernya ditemukan.</p></div>
        : showAll ? <div className="card list-card">{!sheet && <div className="card-head"><h2>{sources.length} ayat sumber</h2><button className="link" onClick={() => setShowAll(false)} type="button">Peta tema</button></div>}
          <div className="list-scroll"><VerseList selectedVerseId={selectedVerseId} sources={sources} /></div></div>
          : <>
            <div aria-label={mapOpen ? "Peta tema" : undefined} aria-modal={mapOpen || undefined} className={`card map-card${mapOpen ? " is-expanded" : ""}`} ref={mapOpen ? overlayRef : undefined} role={mapOpen ? "dialog" : undefined} tabIndex={mapOpen ? -1 : undefined}>
              {!sheet && <div className="card-head"><h2>Peta tema</h2></div>}{map}</div>
            <VerseCard onSelect={setSelectedVerseId} onShowAll={() => { setExpanded(false); setShowAll(true); }} selectedVerseId={verseId} sources={sources} />
          </>}
    </section>}
  </div>;
}
