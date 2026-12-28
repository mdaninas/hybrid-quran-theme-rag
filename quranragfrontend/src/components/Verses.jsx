import { ayahEnd, toStandardArabic } from "../arabic";
import { themePath } from "../labels";
import { useCopy } from "../useCopy";
import { ChevronIcon } from "./Icons";

/** Verse text whose end-of-ayah sign never wraps onto a line of its own. */
export function ArabicVerse({ text, verseId }) {
  const words = toStandardArabic(text).trim().split(/\s+/);
  const last = words.pop();
  return <p className="arabic" dir="rtl" lang="ar">
    {words.join(" ")}{" "}<span className="keep">{last} <span className="ayah-end">{ayahEnd(verseId)}</span></span>
  </p>;
}

function CopyVerse({ reference, source }) {
  const [label, copy] = useCopy("Salin");
  return <button aria-label={`Salin ${reference}`} className="action" type="button"
    onClick={() => copy([source.ayat_arab, source.ayat_indonesia, `(${reference})`].filter(Boolean).join("\n\n"))}>{label}</button>;
}

export function Verse({ children, selected, source }) {
  const reference = `QS. ${source.surah} ${source.id_surah_ayat}`;
  return <article className={`verse${selected ? " is-selected" : ""}`} id={`source-${source.id_surah_ayat}`}>
    <header><h3>{reference}</h3><CopyVerse reference={reference} source={source} /></header>
    {source.ayat_arab && <ArabicVerse text={source.ayat_arab} verseId={source.id_surah_ayat} />}
    <p className="translation">{source.ayat_indonesia}</p>
    {children}
  </article>;
}

/** One verse at a time, with steps to the previous and next source. */
export function VerseCard({ onSelect, onShowAll, selectedVerseId, sources }) {
  const index = Math.max(0, sources.findIndex((source) => source.id_surah_ayat === selectedVerseId));
  const step = (offset) => onSelect(sources[(index + offset + sources.length) % sources.length].id_surah_ayat);
  return <section aria-label="Ayat terpilih" className="card verse-card">
    <div className="verse-scroll" key={sources[index].id_surah_ayat}><Verse source={sources[index]} /></div>
    <footer>
      {sources.length > 1 && <div><button aria-label="Ayat sebelumnya" className="step is-back" onClick={() => step(-1)} type="button"><ChevronIcon size={18} /></button>
        <span>{index + 1} dari {sources.length}</span>
        <button aria-label="Ayat berikutnya" className="step" onClick={() => step(1)} type="button"><ChevronIcon size={18} /></button></div>}
      <button className="link" onClick={onShowAll} type="button">Semua ayat</button>
    </footer>
  </section>;
}

export function VerseList({ selectedVerseId, sources }) {
  return <div className="verse-list">{sources.map((source) => <Verse key={source.id_surah_ayat} selected={source.id_surah_ayat === selectedVerseId} source={source}>
    {source.themes.length > 0 && <details><summary>Tema ayat ini</summary><ul>{source.themes.map((theme) => <li key={theme}>{themePath(theme)}</li>)}</ul></details>}
  </Verse>)}</div>;
}
