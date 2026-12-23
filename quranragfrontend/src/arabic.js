// The dataset uses the King Fahd Complex font encoding, where a few marks borrow
// code points that other fonts draw differently. Map them to their standard Unicode
// equivalents so open tanween and silent letters are drawn correctly.
const STANDARD_MARKS = {
  "\u0657": "\u08F0", // open fathatan
  "\u065E": "\u08F1", // open dammatan
  "\u0656": "\u08F2", // open kasratan
  "\u0652": "\u06DF", // silent letter
};

export function toStandardArabic(text) {
  return String(text || "").replace(/[\u0652\u0656\u0657\u065E]/g, (mark) => STANDARD_MARKS[mark]);
}

/** End-of-ayah sign with the verse number, e.g. "2:153" becomes ۝١٥٣. */
export function ayahEnd(verseId) {
  const number = String(verseId).split(":")[1] || "";
  return `\u06DD${number.replace(/\d/g, (digit) => String.fromCharCode(0x0660 + Number(digit)))}`;
}
