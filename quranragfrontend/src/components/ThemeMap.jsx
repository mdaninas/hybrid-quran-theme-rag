import { useEffect, useMemo, useRef, useState } from "react";
import { buildMap, layoutMap, wrapText } from "../themeMap";
import { MinusIcon, PlusIcon } from "./Icons";

const COLORS = ["#3b5bfd", "#ff7550", "#e8931a", "#8a5cf6", "#0f9e8c", "#e5488a", "#2f8fd6", "#7a8b1f", "#c2571a", "#5a6b8c"];
const HOME = { x: 0, y: 0, k: 1 };
const clampScale = (k) => Math.min(4, Math.max(0.5, k));

/** Zooms around a fixed point so it stays under the pointer. */
function zoomAt(view, factor, px, py) {
  const k = clampScale(view.k * factor);
  return { k, x: px - ((px - view.x) * k) / view.k, y: py - ((py - view.y) * k) / view.k };
}

export default function ThemeMap({ graphs, interactive = true, onSelectVerse, selectedVerseId, tools }) {
  const boxRef = useRef(null);
  const [size, setSize] = useState({ width: 440, height: 460 });
  const [view, setView] = useState(HOME);
  const [picked, setPicked] = useState(null);
  const pointers = useRef(new Map());
  const dragged = useRef(false);
  const map = useMemo(() => buildMap(graphs), [graphs]);
  // Small panels shrink the whole map and large ones enlarge it, so nothing is cut off or lost in space.
  const base = size.height < 300 ? size.height / 300 : Math.min(1.5, Math.max(1, Math.min(size.width / 620, size.height / 560)));
  const layout = useMemo(() => layoutMap(map, size.width / base, size.height / base), [map, size, base]);
  const withVerse = map.branches.findIndex((branch) => branch.verses.includes(selectedVerseId));
  const active = picked !== null && map.branches[picked] && (!selectedVerseId || map.branches[picked].verses.includes(selectedVerseId)) ? picked : withVerse;

  useEffect(() => { setView(HOME); setPicked(null); }, [graphs]);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      if (box.clientWidth && box.clientHeight) setSize({ width: box.clientWidth, height: box.clientHeight });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !interactive) return undefined;
    // React's wheel listener is passive, so the page would scroll along with the map.
    const onWheel = (event) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      setView((current) => zoomAt(current, Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top));
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [interactive]);

  const zoom = (factor) => setView((current) => zoomAt(current, factor, size.width / 2, size.height / 2));
  const onPointerDown = (event) => {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) dragged.current = false;
  };
  const onPointerMove = (event) => {
    const last = pointers.current.get(event.pointerId);
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    if (!dragged.current && Math.hypot(dx, dy) < 4) return;
    if (!dragged.current) { dragged.current = true; event.currentTarget.setPointerCapture?.(event.pointerId); }
    const others = [...pointers.current].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (others.length) {
      const rect = boxRef.current.getBoundingClientRect();
      const other = others[0];
      const factor = Math.hypot(event.clientX - other.x, event.clientY - other.y) / (Math.hypot(last.x - other.x, last.y - other.y) || 1);
      setView((current) => zoomAt(current, factor, (event.clientX + other.x) / 2 - rect.left, (event.clientY + other.y) / 2 - rect.top));
    } else setView((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
  };
  const onPointerEnd = (event) => pointers.current.delete(event.pointerId);
  const pick = (action) => (event) => { event.stopPropagation(); if (interactive && !dragged.current) action(); };
  const title = wrapText(map.title, 11, 3);
  // Too many branches or too little room: name only the chosen theme.
  const crowded = map.branches.length > 7 || size.height < 300;
  const core = Math.min(40, Math.max(33, layout.cy / 4.5));

  return <div className="theme-map">
    <div className="map-box" ref={boxRef}>
      <svg aria-label={`Peta tema ${map.title}: ${map.branches.map((branch) => `${branch.name}, ${branch.verses.length} ayat`).join("; ")}`} role="img"
        className={interactive ? "is-interactive" : undefined} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} width={size.width}
        {...(interactive ? { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd } : {})}>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k * base})`}>
          {layout.branches.map((branch, index) => {
            const mx = (layout.cx + branch.x) / 2 + Math.sin(branch.angle) * 22;
            const my = (layout.cy + branch.y) / 2 - Math.cos(branch.angle) * 22;
            return <path className={index === active ? "map-link is-active" : "map-link"} d={`M${layout.cx} ${layout.cy}Q${mx} ${my} ${branch.x} ${branch.y}`} key={branch.path}
              pathLength="1" style={{ "--c": COLORS[index % COLORS.length], "--i": index }} />;
          })}
          <g className="map-core"><circle className="map-core-halo" cx={layout.cx} cy={layout.cy} r={core + 11} /><circle cx={layout.cx} cy={layout.cy} r={core} />
            {title.map((line, i) => <text key={line} fontSize={title.length > 1 || line.length > 7 ? 13 : 18} textAnchor="middle" x={layout.cx} y={layout.cy + 6 + (i - (title.length - 1) / 2) * 15}>{line}</text>)}</g>
          {layout.branches.map((branch, index) => <g className={`map-branch${index === active ? " is-active" : ""}`} key={branch.path} style={{ "--c": COLORS[index % COLORS.length], "--i": index }}>
            {branch.verses.map((verse) => <line key={verse.id} x1={branch.x} x2={verse.x} y1={branch.y} y2={verse.y} />)}
            {branch.verses.map((verse) => <g className={`map-verse${verse.id === selectedVerseId ? " is-selected" : ""}`} key={verse.id}
              onClick={pick(() => { setPicked(index); onSelectVerse?.(verse.id); })}>
              <title>{`QS. ${verse.id}`}</title><circle className="map-hit" cx={verse.x} cy={verse.y} r="10" /><circle className="map-halo" cx={verse.x} cy={verse.y} r="12" /><circle className="map-dot" cx={verse.x} cy={verse.y} r="4.5" />
            </g>)}
            <g className="map-theme" onClick={pick(() => { setPicked(index); if (branch.verses[0]) onSelectVerse?.(branch.verses[0].id); })}>
              <circle cx={branch.x} cy={branch.y} r={index === active ? 12 : 9} />
              {(!crowded || index === active) && branch.lines.map((line, i) => <text key={line} textAnchor="middle" x={branch.x} y={branch.labelY + i * 16}>{line}</text>)}
            </g>
          </g>)}
        </g>
      </svg>
      {interactive && <div className="map-tools">
        <button aria-label="Perbesar peta" onClick={() => zoom(1.35)} type="button"><PlusIcon size={18} /></button>
        <button aria-label="Perkecil peta" onClick={() => zoom(1 / 1.35)} type="button"><MinusIcon size={18} /></button>
        {(view.k !== 1 || view.x !== 0 || view.y !== 0) && <button onClick={() => setView(HOME)} type="button">Pusatkan</button>}
        {tools}
      </div>}
    </div>
    {interactive && active >= 0 && <p className="map-path">{map.branches[active].path}</p>}
  </div>;
}
