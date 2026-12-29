// Copied from the dataset; sample.test.js checks it still matches.

/** Number of verses in each of the 114 surahs, in order. */
export const SURAH_LENGTHS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98,
  135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88,
  75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29,
  22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31,
  50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8,
  19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

/** Themes under "Sabar", in the shape the answer sources use. */
export const SAMPLE_GRAPHS = [
  sampleGraph("AKHLAK > AKHLAK MULIA > SABAR > SETIAP ADA KESULITAN AKAN DATANG KEMUDAHAN", ["94:5", "94:6"]),
  sampleGraph("AKHLAK > AKHLAK MULIA > SABAR > PAHALA BUAT YANG SABAR", ["11:11", "13:22", "13:24", "16:96", "23:111", "25:75", "28:54", "28:80", "33:35", "39:10", "76:12"]),
  sampleGraph("AKHLAK > AKHLAK MULIA > SABAR > RASULULLAH SAW DIPERINTAHKAN UNTUK BERSABAR", ["10:109", "11:49", "11:115", "16:127", "19:65", "30:60", "38:17", "40:55", "40:77", "50:39", "52:48", "68:48", "70:5", "74:7", "76:24"]),
  sampleGraph("AKHLAK > AKHLAK MULIA > SABAR > MENGINGATKAN ORANG LAIN UNTUK BERSABAR", ["90:17", "90:18", "103:2", "103:3"]),
  sampleGraph("AKHLAK > AKHLAK MULIA > SABAR > ALLAH AKAN MENOLONG ORANG YANG SABAR", ["2:153", "2:249", "8:46", "8:66"]),
  sampleGraph("AKHLAK > AKHLAK MULIA > SABAR > SABAR ADALAH KUNCI SEGALA KEBAIKAN", ["2:45", "2:153", "2:250"]),
];

function sampleGraph(path, refs) {
  return { path, nodes: refs.map((ref) => ({ id: `verse:${ref}`, group: "verse", label: ref, verseId: ref })), edges: [] };
}

export const SAMPLE_VERSE = { id_surah_ayat: "94:6", surah: "Ash-Sharh", ayat_arab: "إِنَّ مَعَ ٱلۡعُسۡرِ يُسۡرٗا",
  ayat_indonesia: "sesungguhnya bersama kesulitan ada kemudahan" };
