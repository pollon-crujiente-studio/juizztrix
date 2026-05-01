import type { TetroShape } from "@/game/types";
import { shapeBounds } from "@/game/tetrominoes";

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
  return (
    <div
      className={`relative rounded-2xl p-3 transition-all cursor-pointer select-none ${
        selected
          ? "bg-white ring-4 ring-accent scale-105 shadow-lg"
          : "bg-white/70 hover:bg-white hover:scale-[1.03] shadow-md"
      } ${disabled ? "opacity-40 pointer-events-none" : ""}`}
      onClick={onClick}
    >
      <div
        className="grid gap-0.5 mx-auto"
        style={{
          gridTemplateColumns: `repeat(${w}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${h}, ${cellSize}px)`,
          width: w * cellSize + (w - 1) * 2,
          height: h * cellSize + (h - 1) * 2,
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