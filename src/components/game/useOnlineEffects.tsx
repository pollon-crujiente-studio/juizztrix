import { useEffect, useRef, useState, type RefObject } from "react";
import type { FruitId, GameState } from "@/game/types";
import { cleanOnlineState, onlineMoveDuration, type OnlineState } from "@/game/onlineMove";
import { playDrop, playBubble, playSplash, playJingle, playApplause } from "@/lib/sounds";
import FruitSlice from "@/components/FruitSlice";

interface FlyingFruit { id: string; fruit: FruitId; x: number; y: number; size: number; dx: number; dy: number }

/** Database carries the final state and a bounded visual snapshot; no broadcast race is needed. */
export function useOnlineEffects(
  setState: (state: GameState) => void,
  cups: [RefObject<HTMLDivElement | null>, RefObject<HTMLDivElement | null>],
) {
  const [clearing, setClearing] = useState(new Map<string, FruitId>());
  const [flipping, setFlipping] = useState(new Set<string>());
  const [multi, setMulti] = useState<number | null>(null);
  const [flying, setFlying] = useState<FlyingFruit[]>([]);
  const [animating, setAnimating] = useState(false);
  const busy = useRef(false);
  const seen = useRef(new Set<string>());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const pending = useRef<OnlineState | null>(null);
  const applyRef = useRef<(snapshot: OnlineState, replay?: boolean) => void>(() => {});
  const later = (callback: () => void, ms: number) => {
    const id = setTimeout(() => { timers.current.delete(id); callback(); }, ms);
    timers.current.add(id);
  };
  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current.clear(); }, []);

  const apply = (snapshot: OnlineState, replay = true) => {
    const move = snapshot.onlineMove;
    // Abandonment/timeout supersedes a visual sequence immediately.
    if (snapshot.winner && /Abandono|Rival desconectado|Tiempo de J/.test(snapshot.message)) {
      timers.current.forEach(clearTimeout); timers.current.clear();
      busy.current = false; pending.current = null;
      setAnimating(false); setClearing(new Map()); setFlipping(new Set()); setMulti(null); setFlying([]);
      setState(cleanOnlineState(snapshot));
      return;
    }
    if (move && seen.current.has(move.id)) return;
    if (busy.current) { pending.current = snapshot; return; }
    if (move) {
      seen.current.add(move.id);
      if (seen.current.size > 100) seen.current.delete(seen.current.values().next().value!);
    }
    if (!replay || !move) { setState(cleanOnlineState(snapshot)); return; }
    busy.current = true; setAnimating(true);
    setState({ ...move.before, board: move.preClearBoard });
    playDrop();
    if (move.flippedCells.length) {
      later(() => { setFlipping(new Set(move.flippedCells.map(c => `${c.x},${c.y}`))); playBubble(0.85); }, 150);
      later(() => setFlipping(new Set()), 1050);
    }
    if (move.clearedCells.length) {
      later(() => {
        const map = new Map<string, FruitId>();
        move.clearedCells.forEach(c => {
          const fruit = move.preClearBoard[c.y]?.[c.x]?.fruit;
          if (fruit) map.set(`${c.x},${c.y}`, fruit);
        });
        setClearing(map); playSplash();
      }, 750);
      later(playJingle, 950);
      if (move.linesCleared >= 2) {
        later(() => { setMulti(move.linesCleared); playApplause(move.linesCleared >= 3 ? 2 : 1); }, 1000);
        later(() => setMulti(null), 2800);
      }
      later(() => {
        const fruits: FlyingFruit[] = [];
        move.clearedCells.forEach((c, index) => {
          const cell = move.preClearBoard[c.y]?.[c.x];
          const source = document.querySelector<HTMLElement>(`[data-cell="${c.x},${c.y}"]`);
          const target = cell ? cups[cell.owner - 1]?.current?.querySelector(".smoothie-glass") : null;
          if (!cell || !source || !target) return;
          const from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
          const size = Math.min(48, from.width * 0.85);
          const x = from.left + (from.width - size) / 2, y = from.top + (from.height - size) / 2;
          fruits.push({ id: `${move.id}-${index}`, fruit: cell.fruit, x, y, size,
            dx: to.left + to.width / 2 - x - size / 2, dy: to.top + to.height * 0.7 - y - size / 2 });
        });
        setFlying(fruits);
      }, 1350);
      later(() => { setFlying([]); setClearing(new Map()); }, 2250);
    }
    later(() => {
      setState(cleanOnlineState(snapshot)); busy.current = false; setAnimating(false);
      const next = pending.current; pending.current = null;
      if (next) applyRef.current(next);
    }, onlineMoveDuration(move));
  };
  applyRef.current = apply;
  return { apply, clearing, flipping, multi, flying, animating, busy };
}

export function OnlineFlyingFruits({ fruits }: { fruits: FlyingFruit[] }) {
  return <div className="fixed inset-0 pointer-events-none z-30" aria-hidden>
    {fruits.map(f => <div key={f.id} className="absolute animate-fly-to-cup" style={{
      left: f.x, top: f.y, width: f.size, height: f.size,
      "--dx": `${f.dx}px`, "--dy": `${f.dy}px`,
    } as React.CSSProperties}><FruitSlice fruit={f.fruit} size={f.size}/></div>)}
  </div>;
}