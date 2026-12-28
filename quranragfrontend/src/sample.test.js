import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SAMPLE_GRAPHS, SAMPLE_VERSE, SURAH_LENGTHS } from "./sample";

const data = (name) => JSON.parse(readFileSync(`../quranrag/process/${name}`, "utf-8"));

/** Every "surah:ayat" reference found anywhere under a theme. */
function refsUnder(node, found = new Set()) {
  if (node && typeof node === "object") {
    if ("surah" in node && "ayat" in node) found.add(`${node.surah}:${node.ayat}`);
    else Object.values(node).forEach((child) => refsUnder(child, found));
  }
  return found;
}

function findTheme(node, name) {
  if (!node || typeof node !== "object") return null;
  if (!Array.isArray(node) && name in node) return node[name];
  for (const child of Object.values(node)) {
    const match = findTheme(child, name);
    if (match) return match;
  }
  return null;
}

it("keeps landing page content identical to the dataset", () => {
  expect(SURAH_LENGTHS).toEqual(data("READY/NODE_SURAH.json").map((surah) => Number(surah.total_ayat)));
  const verse = data("READY/NODE_AYAT.json").find((v) => v["surah:ayat"] === SAMPLE_VERSE.id_surah_ayat);
  expect(SAMPLE_VERSE.ayat_arab).toBe(verse.ayat_arab);
  expect(SAMPLE_VERSE.ayat_indonesia).toBe(verse.ayat_bahasa_indonesia);
  // The theme file names a few verses that do not exist; the server drops them too.
  const existing = new Set(data("READY/NODE_AYAT.json").map((v) => v["surah:ayat"]));
  const patience = findTheme(findTheme(data("tematik_.json"), "AKHLAK MULIA"), "SABAR");
  for (const graph of SAMPLE_GRAPHS) {
    const refs = refsUnder(findTheme(patience, graph.path.split(" > ").at(-1)));
    expect(new Set(graph.nodes.map((node) => node.verseId))).toEqual(refs.intersection(existing));
  }
});
