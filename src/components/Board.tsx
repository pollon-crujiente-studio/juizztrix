import { useState } from "react";
import type { Board, GameState, TetroShape } from "@/game/types";
import { SIZE, canPlace, getPlacementCells } from "@/game/engine";
import FruitSlice from "./FruitSlice";

interface Props {
  state: GameState;
  selectedShape: TetroShape | null;
  clearing: Set<string>;
  flipping: Set<string>;
  onPlace: (x: number, y: number) => void;
}

export default function BoardView({ state, selectedShape, clearing, flipping, onPlace }: Props) {
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const board: Board = state.board;

  const previewCells = (() => {
    if (!selectedShape || !hover) return null;
    const cells = getPlacementCells(selectedShape, hover.x, hover.y);
    const check = canPlace(state, selectedShape, hover.x, hover.y);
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
          className="grid gap-1.5 mx-auto"
          style={{
            gridTemplateColumns: `repeat(${SIZE}, minmax(0,1fr))`,
            width: "min(86vw, 540px)",
          }}
          onMouseLeave={() => setHover(null)}
        >
          {Array.from({ length: SIZE * SIZE }).map((_, i) => {
            const x = i % SIZE;
            const y = Math.floor(i / SIZE);
            const cell = board[y][x];
            const key = `${x},${y}`;
            const isPreview = previewCells?.cells.some((c) => c.x === x && c.y === y);
            const previewOk = previewCells?.ok;
            const isClearing = clearing.has(key);
            const isFlipping = flipping.has(key);

            return (
              <button
                key={key}
                type="button"
                onMouseEnter={() => setHover({ x, y })}
                onClick={() => onPlace(x, y)}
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
                    className={`relative ${isClearing ? "animate-pulse" : "animate-pop-in"}`}
                    style={{
                      transform: isClearing ? "scale(0.2)" : "scale(1)",
                      opacity: isClearing ? 0 : 1,
                      transition: "transform 0.5s, opacity 0.5s",
                    }}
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
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}