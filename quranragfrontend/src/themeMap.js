import { themeSentence } from "./labels";

/** The theme all answers share becomes the centre; each path's last theme is a branch with its verses. */
export function buildMap(graphs) {
  const paths = graphs.map((graph) => graph.path.split(">").map((part) => part.trim()).filter(Boolean));
  const shortest = Math.min(...paths.map((path) => path.length));
  let shared = 0;
  while (shared < shortest - 1 && paths.every((path) => path[shared] === paths[0][shared])) shared += 1;
  return {
    title: shared ? themeSentence(paths[0][shared - 1]) : "Jawaban",
    branches: graphs.map((graph, index) => ({
      name: themeSentence(paths[index].at(-1)),
      path: paths[index].map(themeSentence).join(" › "),
      verses: graph.nodes.filter((node) => node.group === "verse").map((node) => node.verseId),
    })),
  };
}

export function wrapText(text, width, maxLines) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = lines.at(-1);
    if (line && `${line} ${word}`.length > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  if (lines.length <= maxLines) return lines;
  return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]}…`];
}

const PER_RING = 11;

/** Places branches on an ellipse around the centre and fans each branch's verses outwards. */
export function layoutMap({ branches }, width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.min(230, Math.max(90, width / 2 - 80));
  const ry = Math.min(190, Math.max(80, height / 2 - 72));
  const start = branches.length === 2 ? 0 : -Math.PI / 2;
  return { cx, cy, branches: branches.map((branch, index) => {
    const angle = start + (index * 2 * Math.PI) / branches.length;
    const x = cx + Math.cos(angle) * rx;
    const y = cy + Math.sin(angle) * ry;
    const verses = branch.verses.map((id, i) => {
      const ring = Math.floor(i / PER_RING);
      const count = Math.min(PER_RING, branch.verses.length - ring * PER_RING);
      const spread = Math.min(1.9, 0.34 * count);
      const at = angle + (count > 1 ? ((i % PER_RING) / (count - 1) - 0.5) * spread : 0);
      const distance = 32 + ring * 13 + (i % 2) * (count > 6 ? 6 : 0);
      return { id, x: x + Math.cos(at) * distance, y: y + Math.sin(at) * distance };
    });
    const lines = wrapText(branch.name, 20, 3);
    // Labels sit on the side facing the centre, away from the verses.
    const above = Math.sin(angle) > 0.2;
    return { ...branch, angle, x, y, verses, lines, labelY: above ? y - 22 - (lines.length - 1) * 16 : y + 29 };
  }) };
}
