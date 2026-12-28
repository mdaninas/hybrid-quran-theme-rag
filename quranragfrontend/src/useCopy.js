import { useEffect, useRef, useState } from "react";

/** Copies text and returns a label that reports the result for a moment. */
export function useCopy(idleLabel) {
  const [label, setLabel] = useState(idleLabel);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Tersalin");
    } catch {
      setLabel("Gagal menyalin");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLabel(idleLabel), 1800);
  };
  return [label, copy];
}
