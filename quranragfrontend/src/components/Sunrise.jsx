import { SURAH_LENGTHS } from "../sample";

/** A sun with 114 rays, one per surah; longer surahs have longer rays. */
export default function Sunrise({ className, stroke = 2.6, radius = 92, length = 112 }) {
  const size = radius + length + 12;
  return <svg aria-hidden="true" className={`sunrise ${className || ""}`} viewBox={`0 0 ${size * 2} ${size}`}>
    {SURAH_LENGTHS.map((verses, index) => {
      const angle = Math.PI * (1 - index / 113);
      const end = radius + 8 + Math.sqrt(verses / 286) * length;
      const x = Math.cos(angle);
      const y = -Math.sin(angle);
      return <line key={index} pathLength="1" strokeLinecap="round" strokeWidth={stroke} style={{ "--at": index / 113 }}
        x1={size + x * radius} x2={size + x * end} y1={size - 4 + y * radius} y2={size - 4 + y * end} />;
    })}
  </svg>;
}
