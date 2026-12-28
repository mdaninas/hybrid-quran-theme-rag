/** Theme names are stored in capitals; show them in title case so they are easier to read. */
export function themeLabel(text) {
  const label = String(text || "");
  if (label !== label.toUpperCase()) return label;
  return label.toLowerCase().replace(/(^|[\s(])\p{L}/gu, (match) => match.toUpperCase());
}

export function themePath(path) {
  return String(path || "").split(">").map((part) => themeLabel(part.trim())).join(" › ");
}

/** Sentence case for landing page themes, keeping the names that are always capitalised. */
export function themeSentence(text) {
  const label = String(text || "").toLowerCase();
  return (label.charAt(0).toUpperCase() + label.slice(1))
    .replace(/\b(allah|rasulullah)\b/gi, (name) => name.charAt(0).toUpperCase() + name.slice(1))
    .replace(/\bsaw\b/g, "SAW");
}
