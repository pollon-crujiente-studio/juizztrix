import { useEffect, useRef, useState } from "react";
import type { Board, FruitId, GameState, TetroShape } from "@/game/types";
import { SIZE, canPlace, getPlacementCells } from "@/game/engine";
import FruitSlice, { fruitColor } from "./FruitSlice";
import LiquidSplash from "./LiquidSplash";

export type BoardSkin = "glass" | "wood" | "slate";

interface Props {
  state: GameState;
  selectedShape: TetroShape | null;
  clearing: Map<string, FruitId>;
  flipping: Set<string>;
  /** Cells that should briefly do a 3D flip (used on phase transition). */
  phaseFlipping?: Set<string>;
  onPlace: (x: number, y: number) => void;
  cursor?: { x: number; y: number } | null;
  onCursorChange?: (c: { x: number; y: number } | null) => void;
  onRotate?: () => void;
  /** When set, overrides the default responsive width with a fixed pixel size. */
  boardWidth?: number;
  /** Enable touch-drag-to-place + two-finger-rotate gesture handling. */
  touchMode?: boolean;
  /** Visual style of the board frame and cells. */
  skin?: BoardSkin;
}

export default function BoardView({
  state,
  selectedShape,
  clearing,
  flipping,
  phaseFlipping,
  onPlace,
  cursor,
  onCursorChange,
  onRotate,
  boardWidth,
  touchMode,
  skin = "glass",
}: Props) {
  const [hoverInternal, setHoverInternal] = useState<{ x: number; y: number } | null>(null);
  const hover = cursor !== undefined ? cursor : hoverInternal;
  const setHover = (c: { x: number; y: number } | null) => {
    if (onCursorChange) onCursorChange(c);
    else setHoverInternal(c);
  };
  const gridRef = useRef<HTMLDivElement | null>(null);
  const board: Board = state.board;

  // Measure the actual cell size so fruits fit perfectly inside (touching the
  // cell walls but never overflowing them — overflow was deforming the board
  // on narrow mobile portrait viewports).
  const [cellPx, setCellPx] = useState<number>(0);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const update = () => {
      const r = grid.getBoundingClientRect();
      // grid uses gap-1 (4px) on mobile, gap-1.5 (6px) on md+. Approximate via
      // computed style for accuracy.
      const cs = window.getComputedStyle(grid);
      const gap = parseFloat(cs.columnGap || cs.gap || "0") || 0;
      const inner = r.width - gap * (SIZE - 1);
      setCellPx(Math.max(0, inner / SIZE));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(grid);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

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

  // ---------- Touch handling ----------
  const dragRef = useRef<{ active: boolean; rotateFiredFor: Set<number> }>({
    active: false,
    rotateFiredFor: new Set(),
  });

  const cellFromTouch = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const grid = gridRef.current;
    if (!grid) return null;
    const r = grid.getBoundingClientRect();
    const relX = clientX - r.left;
    const relY = clientY - r.top;
    if (relX < 0 || relY < 0 || relX > r.width || relY > r.height) return null;
    const cellW = r.width / SIZE;
    const cellH = r.height / SIZE;
    const x = Math.max(0, Math.min(SIZE - 1, Math.floor(relX / cellW)));
    const y = Math.max(0, Math.min(SIZE - 1, Math.floor(relY / cellH)));
    return { x, y };
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (!touchMode) return;
    // If we're already dragging and a second finger lands, rotate (once per touch id).
    if (dragRef.current.active && e.touches.length >= 2) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (!dragRef.current.rotateFiredFor.has(t.identifier)) {
          dragRef.current.rotateFiredFor.add(t.identifier);
          onRotate?.();
        }
      }
      e.preventDefault();
      return;
    }
    // First finger: start drag.
    const t = e.touches[0];
    const cell = cellFromTouch(t.clientX, t.clientY);
    if (cell) {
      dragRef.current.active = true;
      dragRef.current.rotateFiredFor = new Set();
      setHover(cell);
      e.preventDefault();
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!touchMode || !dragRef.current.active) return;
    const t = e.touches[0];
    if (!t) return;
    const cell = cellFromTouch(t.clientX, t.clientY);
    if (cell) setHover(cell);
    e.preventDefault();
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchMode) return;
    // Only commit the placement when ALL fingers have lifted.
    if (e.touches.length === 0 && dragRef.current.active) {
      dragRef.current.active = false;
      dragRef.current.rotateFiredFor.clear();
      const last = e.changedTouches[0];
      const cell = last ? cellFromTouch(last.clientX, last.clientY) : hover;
      if (cell && selectedShape) {
        const { ox, oy } = originFromHover(cell);
        onPlace(ox, oy);
      }
    }
  };

  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${SIZE}, minmax(0,1fr))`,
    width: boardWidth ? `${boardWidth}px` : "min(86vw, 540px)",
    touchAction: touchMode ? "none" : undefined,
  };

  return (
    <div className="relative">
      <div
        className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none"
        // Background bubbles: cheaper on mobile (fewer + simpler).
        style={{ contain: "strict" }}
      >
        {Array.from({ length: typeof window !== "undefined" && window.innerWidth < 768 ? 6 : 14 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white/40"
            style={{
              width: 8 + (i % 4) * 6,
              height: 8 + (i % 4) * 6,
              left: `${(i * 73) % 95}%`,
              bottom: -20,
              willChange: "transform, opacity",
              transform: "translateZ(0)",
              animation: `bubble-rise ${6 + (i % 5)}s linear ${i * 0.4}s infinite`,
            }}
          />
        ))}
      </div>

      <div
        className={`${
          skin === "glass" ? "glass-board" : skin === "wood" ? "board-wood" : "board-slate"
        } rounded-3xl p-2 md:p-4 relative`}
      >
        <div
          ref={gridRef}
          className="grid gap-1 md:gap-1.5 mx-auto"
          style={gridStyle}
          onMouseLeave={() => !touchMode && setHover(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            onRotate?.();
          }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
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
                onMouseEnter={() => !touchMode && setHover({ x, y })}
                onClick={() => {
                  if (touchMode) return; // touch handles placement via touchend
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
                className={`aspect-square rounded-lg relative flex items-center justify-center ${
                  !isPreview && skin !== "glass" ? "cell-base" : ""
                }`}
                style={
                  isPreview
                    ? {
                        background: previewOk
                          ? `color-mix(in oklab, ${playerColor} 35%, white)`
                          : "oklch(0.85 0.15 25 / 0.5)",
                        border: `1.5px solid ${
                          previewOk ? playerColor : "oklch(0.6 0.2 25)"
                        }`,
                        boxShadow:
                          "inset 0 -2px 0 oklch(0 0 0 / 0.05), inset 0 2px 0 oklch(1 0 0 / 0.5)",
                      }
                    : skin === "glass"
                    ? {
                        background: "oklch(1 0 0 / 0.35)",
                        border: "1.5px solid oklch(1 0 0 / 0.6)",
                        boxShadow:
                          "inset 0 -2px 0 oklch(0 0 0 / 0.05), inset 0 2px 0 oklch(1 0 0 / 0.5)",
                      }
                    : { borderWidth: "1.5px", borderStyle: "solid" }
                }
              >
                {cell && (
                  <div
                    className={`relative ${
                      dropping.has(key) ? "animate-fruit-drop" : "animate-pop-in"
                    } ${phaseFlipping?.has(key) ? "animate-phase-flip" : ""}`}
                    style={{
                      animationDelay: phaseFlipping?.has(key)
                        ? `${((x + y) % 5) * 60}ms`
                        : undefined,
                    }}
                  >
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
                    <FruitSlice
                      fruit={cell.fruit}
                      size={cellPx > 0 ? Math.floor(cellPx * 0.92) : 56}
                    />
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
