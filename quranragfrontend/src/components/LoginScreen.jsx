import { useRef, useState } from "react";
import previewDesktop from "../assets/preview-desktop.webp";
import previewPhone from "../assets/preview-phone.webp";
import { MAX_QUESTION_LENGTH } from "../constants";
import { SAMPLE_GRAPHS, SAMPLE_VERSE } from "../sample";
import { ArrowIcon, Logo } from "./Icons";
import Sunrise from "./Sunrise";
import ThemeMap from "./ThemeMap";
import { ArabicVerse } from "./Verses";
import "../landing.css";

const TOPICS = [["Ketenangan hati", "Ayat tentang ketenangan hati"], ["Keadilan", "Bagaimana Al-Qur'an menjelaskan keadilan?"], ["Bersyukur", "Apa kata Al-Qur'an tentang bersyukur?"]];
const NEXT = ["Pahala buat yang sabar", "Setiap ada kesulitan akan datang kemudahan", "Mengingatkan orang lain untuk bersabar"];

export default function LoginScreen({ onLogin }) {
  const [name, setName] = useState("");
  const [remember, setRemember] = useState(false);
  const [question, setQuestion] = useState("");
  const questionRef = useRef(null);
  const enterAsGuest = (firstQuestion = "") => onLogin({ name: "Tamu", mode: "guest", remember: false, question: firstQuestion });

  return <main className="landing">
    <div className="hero">
      <Sunrise className="hero-sun" length={150} radius={786} stroke={9} />
      <header className="landing-bar"><Logo size={28} /><strong>Ruang Jelajah</strong>
        <nav aria-label="Halaman ini"><a href="#fitur">Fitur</a><a href="#cara-kerja">Cara kerja</a><a className="dark-button" href="#mulai">Masuk</a></nav></header>
      <div className="hero-text">
        <h1><span>Tanya Al-Qur&apos;an,</span> <span>baca ayat sumbernya</span></h1>
        <p>Tulis pertanyaan dalam bahasa Indonesia. AI mencari tema dan ayat yang terkait, lalu menyusun jawaban dengan rujukan yang bisa Anda periksa.</p>
        <form className="ask" onSubmit={(event) => { event.preventDefault(); if (question.trim()) enterAsGuest(question.trim()); else questionRef.current?.focus(); }}>
          <input aria-describedby="ask-note" aria-label="Pertanyaan Anda" maxLength={MAX_QUESTION_LENGTH} onChange={(event) => setQuestion(event.target.value)} placeholder="Apa makna sabar dalam Al-Qur'an?" ref={questionRef} type="text" value={question} />
          <button type="submit">Tanyakan<ArrowIcon /></button>
        </form>
        <div aria-label="Contoh pertanyaan" className="topics" role="group">{TOPICS.map(([label, text]) => <button aria-pressed={question === text} key={label} onClick={() => { setQuestion(text); questionRef.current?.focus(); }} type="button">{label}</button>)}</div>
        <p className="ask-note" id="ask-note">Tanpa akun. Pertanyaan dikirim ke layanan AI.</p>
      </div>
      <figure className="preview"><picture><source height="1688" media="(max-width: 700px)" srcSet={previewPhone} width="780" />
        <img alt="Contoh tampilan: pertanyaan tentang sabar dengan jawaban, peta tema, dan ayat sumbernya" height="1800" src={previewDesktop} width="2880" /></picture></figure>
    </div>

    <section className="landing-section" id="fitur">
      <h2>Jawaban yang bisa ditelusuri sampai ke ayatnya</h2>
      <div className="tiles">
        <article className="tile tile-verse"><h3>Teks Arab dan terjemahan</h3><p>Setiap rujukan membuka ayat lengkap, dengan harakat yang jelas.</p>
          <div className="tile-ayah"><ArabicVerse text={SAMPLE_VERSE.ayat_arab} verseId={SAMPLE_VERSE.id_surah_ayat} /><p>{SAMPLE_VERSE.ayat_indonesia} (QS. {SAMPLE_VERSE.surah} {SAMPLE_VERSE.id_surah_ayat})</p></div></article>
        <article className="tile tile-map"><h3>Peta tema</h3><p>Lihat tema lain yang terhubung dengan pertanyaan Anda.</p><ThemeMap graphs={SAMPLE_GRAPHS} interactive={false} selectedVerseId="2:249" /></article>
        <article className="tile tile-surahs"><h3>114 surah dalam satu gambar</h3><p>Setiap garis adalah satu surah. Makin panjang garisnya, makin banyak ayatnya.</p><Sunrise /></article>
        <article className="tile tile-next"><h3>Lanjutkan dari jawaban</h3><p>Pilih tema berikutnya, atau tulis pertanyaan baru.</p><ul>{NEXT.map((item) => <li key={item}>{item}<ArrowIcon size={18} /></li>)}</ul></article>
      </div>
    </section>

    <section className="landing-section" id="cara-kerja">
      <h2>Tiga langkah, tanpa akun</h2>
      <ol className="steps">
        <li><h3>Tulis pertanyaan</h3><p>Pakai bahasa sehari-hari. AI mengubahnya menjadi kata kunci pencarian.</p></li>
        <li><h3>Tema dan ayat dicari</h3><p>Pencarian berjalan di 2.809 tema dan 6.236 ayat.</p></li>
        <li><h3>Baca dan periksa</h3><p>Buka rujukannya untuk membaca ayatnya langsung.</p></li>
      </ol>
    </section>

    <section className="enter" id="mulai">
      <Sunrise className="enter-sun" length={150} radius={420} stroke={6} />
      <div className="enter-text"><h2>Mulai menjelajah</h2><p>Profil dan riwayat disimpan di browser ini. Pertanyaan dikirim ke layanan AI untuk mencari dan menyusun jawaban.</p></div>
      <div className="enter-card">
        <button className="dark-button" onClick={() => enterAsGuest()} type="button">Masuk sebagai tamu</button>
        <p>Riwayat tamu hilang saat tab ini ditutup.</p>
        <form onSubmit={(event) => { event.preventDefault(); if (name.trim()) onLogin({ name: name.trim(), mode: "local", remember }); }}>
          <label htmlFor="display-name">Atau pakai nama panggilan</label>
          <div className="name-row"><input autoComplete="nickname" id="display-name" maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="Nama Anda" required type="text" value={name} />
            <button disabled={!name.trim()} type="submit">Mulai jelajah</button></div>
          <label className="remember"><input checked={remember} onChange={(event) => setRemember(event.target.checked)} type="checkbox" />Ingat nama dan riwayat saya di perangkat ini</label>
        </form>
      </div>
    </section>
    <footer className="landing-footer"><span>Ruang Jelajah</span><span>Periksa ayat sebelum mengutip.</span></footer>
  </main>;
}
