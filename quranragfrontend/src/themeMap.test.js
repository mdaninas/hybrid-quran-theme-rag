import { expect, it } from "vitest";
import { buildMap, layoutMap, wrapText } from "./themeMap";

const graph = (path, refs = []) => ({ path, nodes: refs.map((ref) => ({ id: `verse:${ref}`, group: "verse", verseId: ref })), edges: [] });

it("centres the map on the deepest theme all paths share", () => {
  const map = buildMap([graph("AKHLAK > SABAR > PAHALA SABAR", ["2:153"]), graph("AKHLAK > SABAR > PERINTAH")]);
  expect(map.title).toBe("Sabar");
  expect(map.branches[0]).toMatchObject({ name: "Pahala sabar", path: "Akhlak › Sabar › Pahala sabar", verses: ["2:153"] });
});

it("keeps a single path's last theme as a branch and handles unrelated paths", () => {
  expect(buildMap([graph("AKHLAK > SABAR")]).title).toBe("Akhlak");
  expect(buildMap([graph("AKHLAK > SABAR"), graph("ILMU > BELAJAR")]).title).toBe("Jawaban");
});

it("places every verse near its own branch, even with the most the server sends", () => {
  const refs = Array.from({ length: 25 }, (_, i) => `2:${i + 1}`);
  const { branches } = layoutMap(buildMap([graph("A > B", refs), graph("A > C", refs)]), 440, 480);
  for (const branch of branches) for (const verse of branch.verses) expect(Math.hypot(verse.x - branch.x, verse.y - branch.y)).toBeLessThan(70);
  expect(new Set(branches[0].verses.map((v) => `${Math.round(v.x)},${Math.round(v.y)}`)).size).toBe(25);
});

it("wraps long theme names", () => {
  expect(wrapText("Allah akan menolong orang yang sabar", 20, 3)).toEqual(["Allah akan menolong", "orang yang sabar"]);
});
