import { useEffect, useRef, useState } from "react";
import type { Board, FruitId, GameState, TetroShape } from "@/game/types";
import { SIZE, canPlace, getPlacementCells } from "@/game/engine";
import { shapeBounds } from "@/game/tetrominoes";
import FruitSlice, { fruitColor } from "./FruitSlice";
import LiquidSplash from "./LiquidSplash";

export type BoardSkin = "glass" | "wood" | "slate";
export type PreviewStyle = "wave" | "slice" | "bubble";

interface Props {
  state: GameState;
  selectedShape: TetroShape | null;
  clearing: Map<string, FruitId>;
  flipping: Set<string>;
  /** Cells that should briefly do a 3D flip (used on phase transition). */
  phaseFlipping?: Set<string>;
  /** Place piece at origin (ox,oy). */
  onPlace: (x: number, y: number) => void;
  /** Origin (top-left) of the current shadow piece. */
  origin?: { x: number; y: number } | null;
  /** Fired when the user wants to move the shadow to a new origin. */
  onOriginChange?: (o: { x: number; y: number } | null) => void;
  onRotate?: () => void;
  /** When set, overrides the default responsive width with a fixed pixel size. */
  boardWidth?: number;
  /** Enable touch handling (drag-to-move + double-tap-to-confirm + 2-finger rotate). */
  touchMode?: boolean;
  /** Visual style of the board frame and cells. */
  skin?: BoardSkin;
  /** Visual style of the placement shadow. */
  previewStyle?: PreviewStyle;
  /** Optional opponent ghost preview (read-only, semi-transparent). */
  opponentShape?: TetroShape | null;
  opponentOrigin?: { x: number; y: number } | null;
}

export default function BoardView({
  state,
  selectedShape,
  clearing,
  flipping,
  phaseFlipping,
  onPlace,
  origin,
  onOriginChange,
  onRotate,
  boardWidth,
  touchMode,
  skin = "glass",
  previewStyle = "wave",
  opponentShape,
  opponentOrigin,
}: Props) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const board: Board = state.board;

  // Measure cell size so fruits/preview fit perfectly.
  const [cellPx, setCellPx] = useState<number>(0);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const update = () => {
      const r = grid.getBoundingClientRect();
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

  // Track newly-placed cells for the drop animation.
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

  // ---- Preview computation ----
  // Origin is the top-left cell (already normalized to 0,0). The mouse cell
  // becomes the origin directly (the piece appears with its top-left anchored
  // at the mouse tip).
  const previewCells = (() => {
    if (!selectedShape || !origin) return null;
    const cells = getPlacementCells(selectedShape, origin.x, origin.y);
    const check = canPlace(state, selectedShape, origin.x, origin.y);
    return { cells, ok: check.ok, reason: check.reason };
  })();

  const opponentPreviewCells = (() => {
    if (!opponentShape || !opponentOrigin) return null;
    return getPlacementCells(opponentShape, opponentOrigin.x, opponentOrigin.y);
  })();

  // Use the CURRENT player's fruit color for the shadow fill (not the team color).
  const playerFruit = state.players[state.current].fruit;
  const playerFruitColor = fruitColor(playerFruit);
  // Diagonal stripes / waves scroll toward the current player's side.
  const stripeAngle = state.current === 1 ? "135deg" : "45deg";
  const stripeAnimClass = "preview-stripes-up";
  // Forbidden / error tint (red).
  const errorColor = "oklch(0.62 0.22 25)";
  // Marching-ants dashed border color: intense sky blue for both players,
  // red when the placement is not allowed.
  const marchColor = "oklch(0.7 0.18 235)";

  // ---- Touch handling: 2-step placement ----
  // Step 1: drag → moves the shadow. Releasing only commits the shadow position.
  // Step 2: a NEW touch on the shadow → confirms placement.
  // 2-finger tap (anywhere) → rotate (each new second-finger tap rotates once).
  const dragRef = useRef<{
    mode: "idle" | "drag" | "confirm";
    rotateFiredFor: Set<number>;
  }>({ mode: "idle", rotateFiredFor: new Set() });

  const cellFromClient = (clientX: number, clientY: number): { x: number; y: number } | null => {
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

  /** Clamp a desired origin so the whole shape stays inside the board. */
  const clampOrigin = (shape: TetroShape, x: number, y: number) => {
    const { w, h } = shapeBounds(shape);
    return {
      x: Math.max(0, Math.min(SIZE - w, x)),
      y: Math.max(0, Math.min(SIZE - h, y)),
    };
  };

  const isOnShadow = (cell: { x: number; y: number }) => {
    if (!previewCells) return false;
    return previewCells.cells.some((c) => c.x === cell.x && c.y === cell.y);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (!touchMode || !selectedShape) return;
    // Second (or later) finger lands → rotate, once per touch id.
    if (e.touches.length >= 2) {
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
    const t = e.touches[0];
    const cell = cellFromClient(t.clientX, t.clientY);
    if (!cell) return;
    // If touch starts on the existing shadow → confirm mode.
    if (origin && isOnShadow(cell)) {
      dragRef.current.mode = "confirm";
    } else {
      dragRef.current.mode = "drag";
      const clamped = clampOrigin(selectedShape, cell.x, cell.y);
      onOriginChange?.(clamped);
    }
    dragRef.current.rotateFiredFor = new Set();
    e.preventDefault();
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!touchMode || !selectedShape) return;
    if (dragRef.current.mode === "idle") return;
    const t = e.touches[0];
    if (!t) return;
    const cell = cellFromClient(t.clientX, t.clientY);
    if (!cell) return;
    // Any movement converts a "confirm" tap into a drag.
    dragRef.current.mode = "drag";
    const clamped = clampOrigin(selectedShape, cell.x, cell.y);
    onOriginChange?.(clamped);
    e.preventDefault();
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchMode || !selectedShape) return;
    if (e.touches.length !== 0) return;
    const mode = dragRef.current.mode;
    dragRef.current.mode = "idle";
    dragRef.current.rotateFiredFor.clear();
    if (mode === "confirm" && origin) {
      onPlace(origin.x, origin.y);
    }
    // mode === "drag" → leave the shadow where it is, do NOT place.
  };

  // ---- Mouse handling ----
  const onMouseMove = (e: React.MouseEvent) => {
    if (touchMode || !selectedShape) return;
    const cell = cellFromClient(e.clientX, e.clientY);
    if (!cell) return;
    const clamped = clampOrigin(selectedShape, cell.x, cell.y);
    if (!origin || origin.x !== clamped.x || origin.y !== clamped.y) {
      onOriginChange?.(clamped);
    }
  };

  const onMouseLeave = () => {
    // Keep the shadow visible when the mouse leaves so the user keeps context.
  };

  const onClick = (e: React.MouseEvent) => {
    if (touchMode || !selectedShape) return;
    const cell = cellFromClient(e.clientX, e.clientY);
    if (!cell) return;
    const clamped = clampOrigin(selectedShape, cell.x, cell.y);
    onPlace(clamped.x, clamped.y);
  };

  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${SIZE}, minmax(0,1fr))`,
    width: boardWidth ? `${boardWidth}px` : "min(86vw, 540px)",
    touchAction: touchMode ? "none" : undefined,
  };

  // Computed pixel rect for the marching-ants box around the bounding box.
  const marchingBox = (() => {
    if (!selectedShape || !origin || cellPx <= 0) return null;
    const grid = gridRef.current;
    const cs = grid ? window.getComputedStyle(grid) : null;
    const gap = cs ? parseFloat(cs.columnGap || cs.gap || "0") || 0 : 0;
    const { w, h } = shapeBounds(selectedShape);
    const left = origin.x * (cellPx + gap);
    const top = origin.y * (cellPx + gap);
    const width = w * cellPx + (w - 1) * gap;
    const height = h * cellPx + (h - 1) * gap;
    return { left, top, width, height };
  })();

  return (
    <div className="relative">
      <div
        className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none"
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
          className="grid gap-1 md:gap-1.5 mx-auto relative"
          style={gridStyle}
          onMouseMove={onMouseMove}
          onMouseLeave={onMouseLeave}
          onClick={onClick}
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
            // Per-cell semantics: a preview cell can be empty, an allowed
            // overlap (Night), or a forbidden overlap (Twilight or > FLIP_LIMIT).
            const overlapsExisting = isPreview && !!cell;
            const cellAllowed = isPreview && previewOk;
            // intense → empty preview cell
            // dark → allowed overlap
            // red blinking → forbidden overlap (or any cell when the whole
            // placement is rejected and this cell is on top of a fruit)
            const previewKind: "intense" | "dark" | "forbidden" | null = !isPreview
              ? null
              : !cellAllowed && overlapsExisting
                ? "forbidden"
                : !cellAllowed
                  ? "intense"
                  : overlapsExisting
                    ? "dark"
                    : "intense";
            const stripeColor =
              previewKind === "forbidden"
                ? errorColor
                : previewKind === "dark"
                  ? `color-mix(in oklab, ${playerFruitColor} 70%, white)`
                  : playerFruitColor;
            const clearingFruit = clearing.get(key);
            const isClearing = !!clearingFruit;
            const isFlipping = flipping.has(key);
            const isOpponentPreview = opponentPreviewCells?.some(
              (c) => c.x === x && c.y === y,
            );

            return (
              <div
                key={key}
                data-cell={`${x},${y}`}
                className={`aspect-square rounded-lg relative flex items-center justify-center ${
                  !isPreview && skin !== "glass" ? "cell-base" : ""
                }`}
                style={
                  skin === "glass"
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
                      opacity: overlapsExisting ? 0.5 : undefined,
                      transition: "opacity 120ms ease-out",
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
                          background: `radial-gradient(circle, ${playerFruitColor} 0%, transparent 70%)`,
                          animation: "splash 0.6s ease-out forwards",
                        }}
                      />
                    )}
                  </div>
                )}
                {/* Preview overlay — rendered ABOVE the fruit so the shadow
                    visually covers the slice underneath. */}
                {isPreview && (
                  previewStyle === "wave" ? (
                    <div
                      className={`absolute inset-0 rounded-lg pointer-events-none preview-wave ${
                        previewKind === "forbidden" ? "preview-blink" : ""
                      }`}
                      style={
                        {
                          ["--wave-color" as any]: stripeColor,
                          ["--wave-bg" as any]: "transparent",
                          zIndex: 5,
                        } as React.CSSProperties
                      }
                    />
                  ) : previewStyle === "bubble" ? (
                    <div
                      className={`absolute inset-0 rounded-lg pointer-events-none preview-bubble ${
                        previewKind === "forbidden" ? "preview-blink" : ""
                      }`}
                      style={
                        {
                          ["--bubble-color" as any]: stripeColor,
                          zIndex: 5,
                        } as React.CSSProperties
                      }
                    />
                  ) : (
                    <div
                      className={`absolute inset-0 rounded-lg pointer-events-none preview-stripes ${stripeAnimClass} ${
                        previewKind === "forbidden" ? "preview-blink" : ""
                      }`}
                      style={
                        {
                          ["--stripe-color" as any]: stripeColor,
                          ["--stripe-angle" as any]: stripeAngle,
                          backgroundColor: "transparent",
                          zIndex: 5,
                        } as React.CSSProperties
                      }
                    />
                  )
                )}
                {isClearing && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <LiquidSplash color={fruitColor(clearingFruit!)} size={70} />
                  </div>
                )}
                {isOpponentPreview && !isPreview && (
                  <div
                    className="absolute inset-0 rounded-lg pointer-events-none"
                    style={{
                      background: `repeating-linear-gradient(45deg, ${fruitColor(state.players[state.current].fruit)} 0 4px, transparent 4px 8px)`,
                      opacity: 0.45,
                      zIndex: 4,
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* Marching-ants dashed bounding box around the shadow */}
          {marchingBox && previewCells && (
            <div
              className="absolute pointer-events-none preview-march"
              style={
                {
                  left: marchingBox.left,
                  top: marchingBox.top,
                  width: marchingBox.width,
                  height: marchingBox.height,
                  ["--march-color" as any]: previewCells.ok ? marchColor : errorColor,
                } as React.CSSProperties
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}