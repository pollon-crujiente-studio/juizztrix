import { useEffect, useRef, useState } from "react";
import type { Board, FruitId, GameState, TetroShape } from "@/game/types";
import { SIZE, canPlace, getPlacementCells } from "@/game/engine";
import FruitSlice, { fruitColor } from "./FruitSlice";
import LiquidSplash from "./LiquidSplash";

interface Props {
  state: GameState;
  selectedShape: TetroShape | null;
  clearing: Map<string, FruitId>;
  flipping: Set<string>;
  onPlace: (x: number, y: number) => void;
  cursor?: { x: number; y: number } | null;
  onCursorChange?: (c: { x: number; y: number } | null) => void;
  onRotate?: () => void;
}

export default function BoardView({ state, selectedShape, clearing, flipping, onPlace, cursor, onCursorChange, onRotate }: Props) {
  const [hoverInternal, setHoverInternal] = useState<{ x: number; y: number } | null>(null);
  const hover = cursor !== undefined ? cursor : hoverInternal;
  const setHover = (c: { x: number; y: number } | null) => {
    if (onCursorChange) onCursorChange(c);
    else setHoverInternal(c);
  };
  const gridRef = useRef<HTMLDivElement | null>(null);
  const board: Board = state.board;

  // Track which cells are "newly placed" so we can run the drop animation
  // only on freshly-added fruits, not on re-renders.
  const prevBoardRef = useRef<Board | null>(null);
  const [dropping, setDropping] = useState<Set<string>>(new Set());
  useEffect(() => {
    const prev = prevBoardRef.current;
    const newly = new Set<string>();
    if (prev) {
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const cur = board[y][x];
          const old = prev[y][x];
          if (cur && (!old || old.owner !== cur.owner || old.fruit !== cur.fruit)) {
            newly.add(`${x},${y}`);
          }
        }
      }
    }
    prevBoardRef.current = board;
    if (newly.size) {
      setDropping(newly);
      const t = setTimeout(() => setDropping(new Set()), 750);
      return () => clearTimeout(t);
    }
  }, [board]);

  // Compute the geometric center of the selected shape so that the cursor/finger
  // sits at the middle of the piece instead of its top-left corner.
  const shapeCenter = (() => {
    if (!selectedShape || selectedShape.length === 0) return { cx: 0, cy: 0 };
    const xs = selectedShape.map((c) => c.x);
    const ys = selectedShape.map((c) => c.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return {
      cx: Math.round((minX + maxX) / 2),
      cy: Math.round((minY + maxY) / 2),
    };
  })();

  // Translate a hovered cell into the shape's origin (top-left) so the piece is
  // centered on the cursor.
  const originFromHover = (h: { x: number; y: number }) => ({
    ox: h.x - shapeCenter.cx,
    oy: h.y - shapeCenter.cy,
  });

  const previewCells = (() => {
    if (!selectedShape || !hover) return null;
    const { ox, oy } = originFromHover(hover);
    const cells = getPlacementCells(selectedShape, ox, oy);
    const check = canPlace(state, selectedShape, ox, oy);
    return { cells, ok: check.ok, reason: check.reason };
  })();

  const playerColor = state.current === 1 ? "var(--player1)" : "var(--player2)";

  return (
    <div className="relative">
      {/* bubble background */}
      <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
        {Array.from({ length: 14 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white/40"
            style={{
              width: 8 + (i % 4) * 6,
              height: 8 + (i % 4) * 6,
              left: `${(i * 73) % 95}%`,
              bottom: -20,
              animation: `bubble-rise ${6 + (i % 5)}s linear ${i * 0.4}s infinite`,
            }}
          />
        ))}
      </div>

      <div className="glass-board rounded-3xl p-3 md:p-4 relative">
        <div
          ref={gridRef}
          className="grid gap-1.5 mx-auto"
          style={{
            gridTemplateColumns: `repeat(${SIZE}, minmax(0,1fr))`,
            width: "min(86vw, 540px)",
          }}
          onMouseLeave={() => setHover(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            onRotate?.();
          }}
        >
          {Array.from({ length: SIZE * SIZE }).map((_, i) => {
            const x = i % SIZE;
            const y = Math.floor(i / SIZE);
            const cell = board[y][x];
            const key = `${x},${y}`;
            const isPreview = previewCells?.cells.some((c) => c.x === x && c.y === y);
            const previewOk = previewCells?.ok;
            const clearingFruit = clearing.get(key);
            const isClearing = !!clearingFruit;
            const isFlipping = flipping.has(key);

            return (
              <button
                key={key}
                type="button"
                data-cell={`${x},${y}`}
                onMouseEnter={() => setHover({ x, y })}
                onClick={() => {
                  if (selectedShape) {
                    const { ox, oy } = originFromHover({ x, y });
                    onPlace(ox, oy);
                  } else {
                    onPlace(x, y);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setHover({ x, y });
                  onRotate?.();
                }}
                className="aspect-square rounded-lg relative transition-colors flex items-center justify-center"
                style={{
                  background: isPreview
                    ? previewOk
                      ? `color-mix(in oklab, ${playerColor} 35%, white)`
                      : "oklch(0.85 0.15 25 / 0.5)"
                    : "oklch(1 0 0 / 0.35)",
                  border: `1.5px solid ${
                    isPreview ? (previewOk ? playerColor : "oklch(0.6 0.2 25)") : "oklch(1 0 0 / 0.6)"
                  }`,
                  boxShadow: "inset 0 -2px 0 oklch(0 0 0 / 0.05), inset 0 2px 0 oklch(1 0 0 / 0.5)",
                }}
              >
                {cell && (
                  <div
                    className={`relative ${
                      dropping.has(key)
                        ? "animate-fruit-drop"
                        : "animate-pop-in"
                    }`}
                  >
                    {/* owner ring */}
                    <div
                      className="absolute inset-0 rounded-full"
                      style={{
                        boxShadow: `0 0 0 2px ${
                          cell.owner === 1 ? "var(--player1)" : "var(--player2)"
                        }`,
                        borderRadius: "50%",
                        margin: "-2px",
                      }}
                    />
                    <FruitSlice fruit={cell.fruit} size={Math.min(60, 60)} />
                    {isFlipping && (
                      <div
                        className="absolute inset-[-30%] rounded-full pointer-events-none"
                        style={{
                          background: `radial-gradient(circle, ${playerColor} 0%, transparent 70%)`,
                          animation: "splash 0.6s ease-out forwards",
                        }}
                      />
                    )}
                  </div>
                )}
                {isClearing && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <LiquidSplash color={fruitColor(clearingFruit!)} size={70} />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}