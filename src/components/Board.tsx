import { memo, useEffect, useMemo, useRef, useState } from "react";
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
  boardWidth?: number | "fit";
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

type PreviewKind = "intense" | "dark" | "forbidden";

const CELL_INDEXES = Array.from({ length: SIZE * SIZE }, (_, i) => i);

const GLASS_CELL_STYLE: React.CSSProperties = {
  background: "var(--tray-cell)",
  border: "1px solid var(--tray-line)",
  boxShadow: "inset 0 1px 2px var(--lounge-shine), inset 0 -1px 3px var(--lounge-shade)",
};
const PLAIN_CELL_STYLE: React.CSSProperties = { borderWidth: "1.5px", borderStyle: "solid" };

/** Decorative bubbles behind the board. Never changes, so it renders once. */
const BoardBubbles = memo(function BoardBubbles() {
  const count = 8;
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none"
      style={{ contain: "strict" }}
    >
      {Array.from({ length: count }).map((_, i) => (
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
  );
});

interface CellProps {
  x: number;
  y: number;
  fruit: FruitId | null;
  owner: 1 | 2 | null;
  skin: BoardSkin;
  previewKind: PreviewKind | null;
  previewStyle: PreviewStyle;
  stripeColor: string | null;
  stripeAngle: string;
  dropping: boolean;
  phaseFlip: boolean;
  /** Color of the squeeze splash while this cell is being flipped, else null. */
  flipColor: string | null;
  clearingFruit: FruitId | null;
  /** Color of the rival's ghost piece over this cell, else null. */
  opponentColor: string | null;
  opponentForbidden: boolean;
  fruitSize: number;
}

/**
 * One board square. Every prop is a primitive, so React.memo skips the 40+
 * squares that did not change when the shadow moves.
 */
const BoardCell = memo(function BoardCell({
  x,
  y,
  fruit,
  skin,
  previewKind,
  previewStyle,
  stripeColor,
  stripeAngle,
  dropping,
  phaseFlip,
  flipColor,
  clearingFruit,
  opponentColor,
  opponentForbidden,
  fruitSize,
}: CellProps) {
  const isPreview = previewKind !== null;
  const overlapsExisting = isPreview && fruit !== null;
  const blink = previewKind === "forbidden" ? "preview-blink" : "";
  return (
    <div
      data-cell={`${x},${y}`}
      data-testid={`board-cell-${x}-${y}`}
      className={`aspect-square rounded-lg relative flex items-center justify-center ${
        !isPreview && skin !== "glass" ? "cell-base" : ""
      }`}
      style={skin === "glass" ? GLASS_CELL_STYLE : PLAIN_CELL_STYLE}
    >
      {fruit && (
        <div
          className={`relative ${dropping ? "animate-fruit-drop" : "animate-pop-in"} ${
            phaseFlip ? "animate-phase-flip" : ""
          }`}
          style={{
            animationDelay: phaseFlip ? `${((x + y) % 5) * 60}ms` : undefined,
            opacity: overlapsExisting ? 0.5 : undefined,
            transition: "opacity 120ms ease-out",
          }}
        >
          <FruitSlice fruit={fruit} size={fruitSize} />
          {flipColor && (
            <div
              className="absolute inset-[-30%] rounded-full pointer-events-none"
              style={{
                background: `radial-gradient(circle, ${flipColor} 0%, transparent 70%)`,
                animation: "splash 0.6s ease-out forwards",
              }}
            />
          )}
        </div>
      )}
      {/* Preview overlay — rendered ABOVE the fruit so the shadow visually
          covers the slice underneath. */}
      {isPreview &&
        (previewStyle === "wave" ? (
          <div
            className={`absolute inset-0 rounded-lg pointer-events-none preview-wave ${blink}`}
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
            className={`absolute inset-0 rounded-lg pointer-events-none preview-bubble ${blink}`}
            style={{ ["--bubble-color" as any]: stripeColor, zIndex: 5 } as React.CSSProperties}
          />
        ) : (
          <div
            className={`absolute inset-0 rounded-lg pointer-events-none preview-stripes preview-stripes-up ${blink}`}
            style={
              {
                ["--stripe-color" as any]: stripeColor,
                ["--stripe-angle" as any]: stripeAngle,
                backgroundColor: "transparent",
                zIndex: 5,
              } as React.CSSProperties
            }
          />
        ))}
      {clearingFruit && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <LiquidSplash color={fruitColor(clearingFruit)} size={70} />
        </div>
      )}
      {opponentColor && (
        <div
          data-opponent-shadow="true"
          data-testid={`opponent-shadow-${x}-${y}`}
          className={`absolute inset-0 rounded-lg pointer-events-none ${previewStyle === "wave" ? "preview-wave" : previewStyle === "bubble" ? "preview-bubble" : "preview-stripes preview-stripes-up"} ${opponentForbidden ? "preview-blink" : ""}`}
          style={{
            "--wave-color": opponentColor, "--wave-bg": "transparent",
            "--bubble-color": opponentColor, "--stripe-color": opponentColor,
            "--stripe-angle": stripeAngle, opacity: 0.55, zIndex: 4,
          } as React.CSSProperties}
        />
      )}
    </div>
  );
});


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

  // Measure cell size + gap once per resize (ResizeObserver hands us the
  // content box, so no layout read is forced while rendering).
  const [metrics, setMetrics] = useState<{ cellPx: number; gap: number }>({ cellPx: 0, gap: 0 });
  const cellPx = metrics.cellPx;
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      const width = entry.contentRect.width;
      const cs = window.getComputedStyle(grid);
      const gap = parseFloat(cs.columnGap || cs.gap || "0") || 0;
      const next = Math.max(0, (width - gap * (SIZE - 1)) / SIZE);
      setMetrics((m) => (m.cellPx === next && m.gap === gap ? m : { cellPx: next, gap }));
    });
    ro.observe(grid);
    return () => ro.disconnect();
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
  const previewCells = useMemo(() => {
    if (!selectedShape || !origin) return null;
    const cells = getPlacementCells(selectedShape, origin.x, origin.y);
    const check = canPlace(state, selectedShape, origin.x, origin.y);
    return {
      cells,
      keys: new Set(cells.map((c) => `${c.x},${c.y}`)),
      ok: check.ok,
      reason: check.reason,
    };
  }, [state, selectedShape, origin]);

  const opponentKeys = useMemo(() => {
    if (!opponentShape || !opponentOrigin) return null;
    return new Set(
      getPlacementCells(opponentShape, opponentOrigin.x, opponentOrigin.y).map((c) => `${c.x},${c.y}`),
    );
  }, [opponentShape, opponentOrigin]);

  const opponentForbidden = !!opponentShape && !!opponentOrigin && !canPlace(state, opponentShape, opponentOrigin.x, opponentOrigin.y).ok;

  // Use the CURRENT player's fruit color for the shadow fill (not the team color).
  const playerFruit = state.players[state.current].fruit;
  const playerFruitColor = fruitColor(playerFruit);
  // Diagonal stripes / waves scroll toward the current player's side.
  const stripeAngle = state.current === 1 ? "135deg" : "45deg";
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

  // Grid rect cached for the duration of a touch drag (layout is stable while
  // the finger is down), so touchmove never forces a layout read.
  const dragRectRef = useRef<DOMRect | null>(null);
  const cellFromClient = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const grid = gridRef.current;
    if (!grid) return null;
    const r = dragRectRef.current ?? grid.getBoundingClientRect();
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
    return previewCells.keys.has(`${cell.x},${cell.y}`);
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
    dragRectRef.current = gridRef.current?.getBoundingClientRect() ?? null;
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
    if (!origin || origin.x !== clamped.x || origin.y !== clamped.y) {
      onOriginChange?.(clamped);
    }
    e.preventDefault();
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchMode || !selectedShape) return;
    if (e.touches.length !== 0) return;
    dragRectRef.current = null;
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

  // "fit": the frame takes the space its container leaves (CSS container
  // units, see `.board-fit`), so the board can never push the page to scroll.
  const fit = boardWidth === "fit";
  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${SIZE}, minmax(0,1fr))`,
    width: fit ? "100%" : boardWidth ? `${boardWidth}px` : "min(86vw, 540px)",
    touchAction: touchMode ? "none" : undefined,
  };

  // Pixel rect for the marching-ants box, from the cached metrics.
  const marchingBox = useMemo(() => {
    if (!selectedShape || !origin || cellPx <= 0) return null;
    const gap = metrics.gap;
    const { w, h } = shapeBounds(selectedShape);
    return {
      left: origin.x * (cellPx + gap),
      top: origin.y * (cellPx + gap),
      width: w * cellPx + (w - 1) * gap,
      height: h * cellPx + (h - 1) * gap,
    };
  }, [selectedShape, origin, cellPx, metrics.gap]);

  // The fruit fills the whole square; each player is told apart by their fruit.
  const fruitSize = cellPx > 0 ? Math.max(1, Math.floor(cellPx) - 1) : 56;

  return (
    <div className="relative">
      <BoardBubbles />

      <div
        className={`${
          skin === "glass" ? "glass-board" : skin === "wood" ? "board-wood" : "board-slate"
        } game-board-frame rounded-3xl relative ${fit ? "board-fit" : "p-2 md:p-4"}`}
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
          {CELL_INDEXES.map((i) => {
            const x = i % SIZE;
            const y = Math.floor(i / SIZE);
            const cell = board[y]?.[x] ?? null;
            const key = `${x},${y}`;
            const isPreview = previewCells?.keys.has(key) ?? false;
            // intense → empty preview cell
            // dark → allowed overlap
            // forbidden → overlap that is not allowed (blinks red)
            const previewKind: PreviewKind | null = !isPreview
              ? null
              : !previewCells?.ok
                ? cell
                  ? "forbidden"
                  : "intense"
                : cell
                  ? "dark"
                  : "intense";
            const stripeColor =
              previewKind === null
                ? null
                : previewKind === "forbidden"
                  ? errorColor
                  : previewKind === "dark"
                    ? `color-mix(in oklab, ${playerFruitColor} 70%, white)`
                    : playerFruitColor;
            return (
              <BoardCell
                key={key}
                x={x}
                y={y}
                fruit={cell ? cell.fruit : null}
                owner={cell ? cell.owner : null}
                skin={skin}
                previewKind={previewKind}
                previewStyle={previewStyle}
                stripeColor={stripeColor}
                stripeAngle={stripeAngle}
                dropping={dropping.has(key)}
                phaseFlip={phaseFlipping?.has(key) ?? false}
                flipColor={flipping.has(key) ? playerFruitColor : null}
                clearingFruit={clearing.get(key) ?? null}
                opponentColor={!isPreview && opponentKeys?.has(key) ? (opponentForbidden ? errorColor : playerFruitColor) : null}
                opponentForbidden={opponentForbidden}
                fruitSize={fruitSize}
              />
            );
          })}

          {/* Marching-ants dashed bounding box around the shadow */}
          {marchingBox && previewCells && (
            <div
              className="absolute pointer-events-none preview-march"
              style={
                {
                  left: 0,
                  top: 0,
                  transform: `translate3d(${marchingBox.left}px, ${marchingBox.top}px, 0)`,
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