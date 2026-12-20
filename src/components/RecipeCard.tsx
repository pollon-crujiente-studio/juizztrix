import type { TetroShape } from "@/game/types";
import { shapeBounds } from "@/game/tetrominoes";
import { useEffect, useRef, useState } from "react";

interface Props {
  shape: TetroShape;
  selected?: boolean;
  onClick?: () => void;
  onRotate?: () => void;
  color: string;
  size?: number;
  disabled?: boolean;
}

export default function RecipeCard({ shape, selected, onClick, onRotate, color, size = 22, disabled }: Props) {
  const { w, h } = shapeBounds(shape);
  const cellSize = size;
  // Square container: side = max possible shape dimension * cellSize, so the
  // card never resizes when the piece rotates and the board doesn't shift.
  const MAX_DIM = 4; // largest tetromino bounding box dimension
  const inner = MAX_DIM * cellSize + (MAX_DIM - 1) * 2;
  const gridW = w * cellSize + (w - 1) * 2;
  const gridH = h * cellSize + (h - 1) * 2;

  // Rotation animation: only on the selected (current) recipe.
  const [rotateAnim, setRotateAnim] = useState(0);
  const prevShapeRef = useRef<TetroShape | null>(null);
  useEffect(() => {
    const prev = prevShapeRef.current;
    prevShapeRef.current = shape;
    if (selected && prev && prev !== shape) {
      setRotateAnim((n) => n + 1);
    }
  }, [shape, selected]);

  return (
    <div
      className={`comic-recipe relative rounded-2xl p-3 transition-all cursor-pointer select-none ${
        selected
          ? "bg-white ring-4 ring-accent scale-105 shadow-lg"
          : "bg-white/70 hover:bg-white hover:scale-[1.03] shadow-md"
      } ${disabled ? "opacity-40 pointer-events-none" : ""}`}
      onClick={() => {
        // If this card is the active one and a rotate handler exists,
        // tapping/clicking the card rotates it. Otherwise it behaves as a
        // selector.
        if (selected && onRotate) {
          onRotate();
        } else if (onClick) {
          onClick();
        }
      }}
    >
      <div
        className="relative mx-auto flex items-center justify-center"
        style={{
          width: inner,
          height: inner,
        }}
      >
        <div
          key={selected ? rotateAnim : "static"}
          className={`grid gap-0.5 ${selected && rotateAnim > 0 ? "animate-recipe-rotate" : ""}`}
          style={{
            gridTemplateColumns: `repeat(${w}, ${cellSize}px)`,
            gridTemplateRows: `repeat(${h}, ${cellSize}px)`,
            width: gridW,
            height: gridH,
          }}
        >
          {Array.from({ length: w * h }).map((_, i) => {
            const x = i % w;
            const y = Math.floor(i / w);
            const filled = shape.some((c) => c.x === x && c.y === y);
            return (
              <div
                key={i}
                className="rounded-md"
                style={{
                  background: filled ? color : "transparent",
                  boxShadow: filled ? "inset 0 -2px 0 rgba(0,0,0,0.15), inset 0 2px 0 rgba(255,255,255,0.4)" : undefined,
                }}
              />
            );
          })}
        </div>
      </div>
      {selected && onRotate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRotate();
          }}
          className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-primary text-primary-foreground text-display text-base shadow-lg hover:scale-110 active:scale-95 transition-transform"
          aria-label="Rotar receta"
        >
          ↻
        </button>
      )}
    </div>
  );
}