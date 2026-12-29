import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { MAX_QUESTION_LENGTH, MAX_SAVED_MESSAGES, WS_URL } from "../constants";
import { scrollBehavior } from "../motion";
import { emptyEvidence, normalizeEvidence, saveEvidence } from "../session";
import { themeSentence } from "../labels";
import { useCopy } from "../useCopy";
import { ArrowIcon, BookIcon, CheckIcon, CopyIcon, Logo, MapIcon, SendIcon } from "./Icons";
import Sunrise from "./Sunrise";

const suggestions = ["Apa makna sabar dalam Al-Qur'an?", "Ayat tentang ketenangan hati", "Bagaimana Al-Qur'an menjelaskan keadilan?"];
const progressLabels = {
  STEP1: "Memahami pertanyaan", STEP2: "Mencari tema yang cocok",
  STEP3: "Menelusuri hubungan ayat", STEP4: "Mengumpulkan ayat",
  STEP5: "Menyusun jawaban",
};

/** Up to three themes behind an answer, offered as the next question unless just asked. */
function relatedThemes(evidence, asked) {
  const names = evidence.graphs.map((graph) => graph.path.split(">").at(-1).trim()).filter(Boolean);
  return [...new Set(names)].map(themeSentence).filter((theme) => themeQuestion(theme) !== asked).slice(0, 3);
}

function themeQuestion(theme) {
  const text = /^(Allah|Rasulullah)\b/.test(theme) ? theme : theme.charAt(0).toLowerCase() + theme.slice(1);
  return `Ayat tentang ${text}`;
}

const CitationContext = createContext(null);

/** Defined once, so selecting a verse restyles the citation without replacing it and losing focus. */
function AnswerLink({ href, children }) {
  const { evidence, onSelectVerse, selectedVerseId } = useContext(CitationContext);
  // Answers may only cite source verses; any other address was not in the data.
  if (!href?.startsWith("verse:")) return <span>{children}</span>;
  const verseId = href.slice(6);
  if (!evidence.sources.some((source) => source.id_surah_ayat === verseId)) return <span>{children}</span>;
  return <button className={`verse-citation${selectedVerseId === verseId ? " verse-citation-active" : ""}`}
    onClick={() => onSelectVerse(verseId, evidence)} type="button">{children}</button>;
}
const answerComponents = { a: AnswerLink };

function AssistantMessage({ message, selectedVerseId, onOpenSources, onSelectVerse }) {
  const [copyLabel, copy] = useCopy("Salin");
  const citation = useMemo(() => ({ evidence: message.evidence, onSelectVerse, selectedVerseId }), [message.evidence, onSelectVerse, selectedVerseId]);
  return <div className="assistant-message-body">
    <CitationContext.Provider value={citation}>
      <ReactMarkdown components={answerComponents} disallowedElements={["img"]} remarkPlugins={[remarkGfm]}
        urlTransform={(url) => /^verse:\d{1,3}:\d{1,3}$/.test(url) ? url : defaultUrlTransform(url)}>
        {message.text}
      </ReactMarkdown>
    </CitationContext.Provider>
    <div className="answer-actions">
      <button aria-label="Salin jawaban" className="action" onClick={() => copy(message.text)} type="button"><CopyIcon size={18} />{copyLabel}</button>
      {message.evidence.sources.length > 0 && <>
        <button aria-label={`Lihat ${message.evidence.sources.length} ayat terkait`} className="action" onClick={() => onOpenSources(message.evidence, "verses")} type="button"><BookIcon size={18} />{message.evidence.sources.length} ayat</button>
        <button className="action" onClick={() => onOpenSources(message.evidence, "map")} type="button"><MapIcon size={18} />Peta tema</button>
      </>}
    </div>
  </div>;
}

export default function Chat({ conversation, firstQuestion = "", onBusyChange, onConnectionChange, onMessagesChange, onOpenSources, onUpdateEvidence, onSelectVerse, profile, selectedVerseId }) {
  const [messages, setMessages] = useState(() => conversation.messages);
  const [conversationId, setConversationId] = useState(conversation.id);
  const [input, setInput] = useState(firstQuestion);
  const [processing, setProcessing] = useState(false);
  const [activeStep, setActiveStep] = useState(null);
  const [thought, setThought] = useState("");
  const [connection, setConnection] = useState("connecting");
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  // Opening another conversation swaps the messages without dropping the connection.
  if (conversation.id !== conversationId) {
    setConversationId(conversation.id); setMessages(conversation.messages); setError(""); setInput("");
  }
  const wsRef = useRef(null);
  const activeRef = useRef(null);
  const evidenceRef = useRef(emptyEvidence());
  const timerRef = useRef(null);
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);
  const lastQuestionRef = useRef(null);
  const inputRef = useRef(null);
  const firstQuestionRef = useRef(firstQuestion);
  const followScroll = useRef(true);
  const callbacks = useRef({ onConnectionChange, onUpdateEvidence });
  useEffect(() => { callbacks.current = { onConnectionChange, onUpdateEvidence }; }, [onConnectionChange, onUpdateEvidence]);

  const finish = useCallback((reason = "") => {
    window.clearTimeout(timerRef.current);
    activeRef.current = null;
    setProcessing(false);
    setActiveStep(null);
    setThought("");
    if (reason) setError(reason);
  }, []);

  const submit = useCallback((socket, active) => {
    socket.send(JSON.stringify({ type: "ask", request_id: active.id, pertanyaan: active.text }));
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (activeRef.current !== active) return;
      finish("Respons terlalu lama. Silakan coba lagi.");
      wsRef.current?.close();
    }, 150000);
  }, [finish]);

  useEffect(() => {
    setStorageError(!onMessagesChange(conversationId, messages.slice(-MAX_SAVED_MESSAGES)));
  }, [messages, conversationId, onMessagesChange]);

  useEffect(() => {
    let stopped = false;
    let reconnectTimer;
    let attempts = 0;
    const setStatus = (status) => {
      setConnection(status);
      callbacks.current.onConnectionChange(status);
    };
    const connect = () => {
      if (stopped) return;
      setStatus("connecting");
      let socket;
      try {
        socket = new WebSocket(WS_URL);
      } catch {
        setStatus("disconnected");
        setError("Koneksi belum dapat dibuka. Periksa alamat layanan.");
        return;
      }
      wsRef.current = socket;
      socket.onopen = () => {
        if (stopped || wsRef.current !== socket) return;
        attempts = 0;
        setStatus("connected");
        const active = activeRef.current;
        if (!active) return;
        active.resent = true;
        try { submit(socket, active); setThought(""); }
        catch { finish("Pertanyaan gagal dikirim. Silakan coba lagi."); }
      };
      socket.onmessage = (event) => {
        if (stopped || wsRef.current !== socket || !activeRef.current) return;
        let data;
        try { data = JSON.parse(event.data); } catch { finish("Respons server tidak valid. Silakan coba lagi."); return; }
        if (!data || typeof data !== "object") { finish("Respons server tidak valid."); return; }
        if (data.request_id && data.request_id !== activeRef.current.id) return;
        if (data.error || data.type === "error") { finish(data.message || "Pertanyaan gagal diproses."); return; }
        if (data.type === "cancelled") { finish("Pemrosesan dihentikan."); return; }
        if (data.type === "done") { finish("Server selesai tanpa jawaban. Silakan coba lagi."); return; }
        if (data.type !== "step" || !progressLabels[data.agent]) return;
        const payload = data.payload || {};
        setActiveStep(data.agent);
        setThought(typeof payload.thought === "string" ? payload.thought : "");
        if (data.agent === "STEP4") {
          evidenceRef.current = normalizeEvidence(payload);
          callbacks.current.onUpdateEvidence(evidenceRef.current);
          saveEvidence(evidenceRef.current);
          setActiveStep("STEP5");
        }
        if (data.agent === "STEP5") {
          if (typeof payload.jawaban_final !== "string" || !payload.jawaban_final.trim()) {
            finish("Jawaban belum tersedia. Silakan coba lagi."); return;
          }
          const message = { id: crypto.randomUUID(), role: "assistant", text: payload.jawaban_final,
            evidence: evidenceRef.current };
          setMessages((current) => [...current, message].slice(-MAX_SAVED_MESSAGES));
          finish();
        }
      };
      socket.onerror = () => { /* onclose handles recovery once, including failed handshakes. */ };
      socket.onclose = () => {
        if (stopped || wsRef.current !== socket) return;
        setStatus("disconnected");
        const active = activeRef.current;
        if (active?.resent) finish("Koneksi terputus saat memproses. Coba kirim ulang pertanyaan.");
        else if (active) {
          // A server restart or update drops the connection; the next onopen resends once.
          evidenceRef.current = emptyEvidence();
          setActiveStep("STEP1");
          setThought("Koneksi terputus. Menyambung ulang dan mengirim lagi pertanyaanmu.");
        }
        reconnectTimer = window.setTimeout(connect, Math.min(1000 * 2 ** attempts++, 15000));
      };
    };
    connect();
    return () => {
      stopped = true;
      window.clearTimeout(reconnectTimer);
      window.clearTimeout(timerRef.current);
      const socket = wsRef.current;
      wsRef.current = null;
      if (socket) { socket.onclose = null; socket.onmessage = null; socket.onopen = null; socket.close(); }
    };
  }, [finish, submit]);

  useEffect(() => { onBusyChange?.(processing); }, [processing, onBusyChange]);
  // Keep the question at the top of the view, so its answer is read from the start.
  useEffect(() => {
    if (followScroll.current) lastQuestionRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }, [messages, processing]);
  useEffect(() => {
    if (error) bottomRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "end" });
  }, [error]);

  const sendQuestion = (question) => {
    const text = question.trim();
    if (!text || activeRef.current) return;
    if (text.length > MAX_QUESTION_LENGTH) { setError(`Pertanyaan maksimal ${MAX_QUESTION_LENGTH} karakter.`); return; }
    const socket = wsRef.current;
    if (socket?.readyState !== WebSocket.OPEN) { setError("Koneksi belum siap. Pertanyaan tetap tersimpan di kolom input."); setInput(text); return; }
    const active = { id: crypto.randomUUID(), text, resent: false };
    activeRef.current = active;
    evidenceRef.current = emptyEvidence();
    followScroll.current = true;
    setError(""); setProcessing(true); setActiveStep("STEP1"); setThought("");
    // Keep the question available for retry if the connection fails.
    try { submit(socket, active); }
    catch { finish("Pertanyaan gagal dikirim. Silakan coba lagi."); return; }
    setMessages((current) => {
      // Asking again after a failure reuses the unanswered question already on screen.
      const last = current.at(-1);
      if (last?.role === "user" && last.text === text) return current;
      return [...current, { id: crypto.randomUUID(), role: "user", text, evidence: emptyEvidence() }].slice(-MAX_SAVED_MESSAGES);
    });
    setInput("");
    callbacks.current.onUpdateEvidence(emptyEvidence());
    saveEvidence(emptyEvidence());
  };
  const stop = () => {
    const active = activeRef.current;
    if (active && wsRef.current?.readyState === WebSocket.OPEN) {
      try { wsRef.current.send(JSON.stringify({ type: "cancel", request_id: active.id })); }
      catch { /* Closing the socket below also cancels the server task. */ }
    }
    finish("Pemrosesan dihentikan.");
    // A new connection prevents a new question racing the server's cancellation.
    wsRef.current?.close();
  };
  // A question asked on the landing page is sent once, as soon as the connection is ready.
  useEffect(() => {
    if (connection !== "connected" || !firstQuestionRef.current) return;
    const question = firstQuestionRef.current;
    firstQuestionRef.current = "";
    if (input === question) sendQuestion(question);
  });
  // Typing can continue right after an answer; touch keyboards stay closed so they do not cover it.
  const wasProcessing = useRef(false);
  useEffect(() => {
    if (wasProcessing.current && !processing && window.matchMedia?.("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    wasProcessing.current = processing;
  }, [processing]);
  const lastQuestionId = messages.findLast((m) => m.role === "user")?.id;
  const lastMessage = messages.at(-1);
  const steps = Object.keys(progressLabels);
  const lastQuestion = [...messages].reverse().find((m) => m.role === "user")?.text;
  const related = !processing && lastMessage?.role === "assistant" ? relatedThemes(lastMessage.evidence, lastQuestion) : [];

  const lastSources = lastMessage?.role === "assistant" ? lastMessage.evidence : null;

  return <div className={`chat${messages.length ? "" : " is-empty"}`}>
    <div className="chat-log" ref={scrollRef} role="log" aria-label="Percakapan" aria-live="polite"
      onScroll={() => { const el = scrollRef.current; followScroll.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90; }}>
      {!messages.length && <div className="welcome">
        <Sunrise className="welcome-sun" />
        <h1>Assalamu&apos;alaikum{profile.name === "Tamu" ? "" : `, ${profile.name.split(" ")[0]}`}</h1>
        <p>Tema apa yang ingin Anda telusuri hari ini?</p>
        <div className="choices" aria-label="Contoh pertanyaan" role="group">
          {suggestions.map((prompt) => <button disabled={connection !== "connected"} key={prompt} onClick={() => sendQuestion(prompt)} type="button">{prompt}<ArrowIcon size={18} /></button>)}
        </div>
      </div>}
      {messages.map((message) => <article className={`message message-${message.role}`} key={message.id} ref={message.id === lastQuestionId ? lastQuestionRef : undefined}>
        {message.role === "user" ? <p>{message.text}</p> : <>
          <header><Logo size={24} /><strong>Ruang Jelajah</strong>
            {message.evidence.sources.length > 0 && <span>{message.evidence.graphs.length > 0 && `${message.evidence.graphs.length} tema, `}{message.evidence.sources.length} ayat</span>}</header>
          <AssistantMessage message={message} onOpenSources={onOpenSources} onSelectVerse={onSelectVerse} selectedVerseId={selectedVerseId} /></>}
      </article>)}
      {processing && <div className="progress">
        <p className="visually-hidden" role="status">{progressLabels[activeStep] || "Menyiapkan jawaban"}</p>
        <ol>{steps.map((step, index) => {
          const current = steps.indexOf(activeStep);
          const state = index < current ? "done" : index === current ? "active" : "next";
          return <li className={`is-${state}`} key={step}><i>{state === "done" && <CheckIcon size={13} />}</i><div>{progressLabels[step]}
            {step === "STEP4" && state === "done" && evidenceRef.current.sources.length > 0 && <span>{evidenceRef.current.sources.length} ayat ditemukan</span>}
            {state === "active" && thought && <p>{thought}</p>}</div></li>;
        })}</ol>
        <button className="action" type="button" onClick={stop}>Hentikan</button>
      </div>}
      {error && <div className="chat-error" role="alert"><p>{error}</p>{lastQuestion && !processing && <button type="button" className="retry" disabled={connection !== "connected"} onClick={() => sendQuestion(lastQuestion)}>Coba lagi</button>}</div>}
      {related.length > 0 && !error && <div className="related"><h2>Telusuri lebih jauh</h2><div className="choices">
        {related.map((theme) => <button disabled={connection !== "connected"} key={theme} onClick={() => sendQuestion(themeQuestion(theme))} type="button">{theme}<ArrowIcon size={18} /></button>)}
      </div></div>}
      <div ref={bottomRef} />
    </div>
    <div className="composer-area">
      {storageError && <p className="notice" role="status">Riwayat hanya tersedia selama halaman ini terbuka; penyimpanan browser tidak tersedia atau penuh.</p>}
      {connection !== "connected" && <p className="notice" role="status">Menghubungkan ke server. Anda bisa menulis pertanyaan sambil menunggu.</p>}
      {lastSources?.sources.length > 0 && <div className="source-shortcuts">
        <button aria-label="Buka peta tema" onClick={() => onOpenSources(lastSources, "map")} type="button"><MapIcon size={19} />Peta tema</button>
        <button aria-label="Buka semua ayat" onClick={() => onOpenSources(lastSources, "verses")} type="button"><BookIcon size={19} />{lastSources.sources.length} ayat</button>
      </div>}
      <form className="composer" onSubmit={(event) => { event.preventDefault(); sendQuestion(input); }}>
        <textarea aria-label="Pertanyaan tentang Al-Qur'an" aria-describedby="composer-hint" disabled={processing}
          maxLength={MAX_QUESTION_LENGTH} onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); sendQuestion(input); } }}
          placeholder={processing ? "Menunggu jawaban…" : messages.length ? "Tanyakan hal lain" : "Tulis pertanyaan Anda"} ref={inputRef} rows="1" value={input} />
        <button aria-label="Kirim pertanyaan" className="send-button" disabled={!input.trim() || processing || connection !== "connected"} type="submit"><SendIcon size={21} /></button>
      </form>
      <p className="composer-hint" id="composer-hint">Jawaban disusun AI. Periksa ayatnya sebelum mengutip.{input.length > MAX_QUESTION_LENGTH * 0.8 && ` ${input.length}/${MAX_QUESTION_LENGTH}`}</p>
    </div>
  </div>;
}
