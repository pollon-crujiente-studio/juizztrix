import type { Player } from "@/game/types";
import type { FruitId } from "@/game/types";
import RadiationLines from "./RadiationLines";
import FruitSlice from "./FruitSlice";

interface Props {
  player: Player;
  score: number;
  max: number;
  active: boolean;
  fruitColor: string;
  name: string;
  /** Fruit chosen by the player — drawn as a half-moon garnish on the rim. */
  fruit: FruitId;
  /** Compact size for tight portrait/mobile layouts. */
  compact?: boolean;
}

export default function SmoothieCup({ player, score, max, active, fruitColor, name, fruit, compact = false }: Props) {
  const fillPct = Math.min(100, (score / max) * 100);
  const cupW = compact ? 54 : 78;
  const cupH = compact ? 76 : 110;
  const radSize = compact ? 104 : 150;
  const radInner = compact ? 30 : 44;
  const radOuter = compact ? 36 : 52;
  const dotSize = compact ? "w-1.5 h-1.5" : "w-2.5 h-2.5";
  // Player 1 sits on the left of the screen → straw bends LEFT (outside),
  // garnish sits on the RIGHT rim (toward center). Player 2 mirrors.
  const bendOutside = player === 1 ? "left" : "right";
  const garnishSide = player === 1 ? "right" : "left";
  // Straw path: from cup bottom up through rim, then a quadratic bend to
  // the outside, ending well above the rim. Stroke-based so it reads as a
  // tube and lets us cap the ends cleanly.
  const strawPath =
    bendOutside === "left"
      ? "M55 128 L55 18 Q55 6 45 6 L22 6"
      : "M45 128 L45 18 Q45 6 55 6 L78 6";
  const garnishSize = compact ? 28 : 40;
  return (
    <div
      className={`flex flex-col items-center gap-2 transition-all ${
        active ? "scale-105" : "opacity-70"
      }`}
    >
      <div
        className={`text-display ${compact ? "text-[10px] px-2 py-0.5" : "text-base px-3 py-1"} rounded-full ${
          active ? "bg-accent text-accent-foreground shadow-md" : "bg-muted text-muted-foreground"
        }`}
      >
        {name}
      </div>
      <div className="relative">
        {active && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none -z-0">
            <RadiationLines
              color={fruitColor}
              size={radSize}
              count={14}
              speed={6}
              thickness={2.5}
              innerRadius={radInner}
              outerRadius={radOuter}
            />
          </div>
        )}
        <svg viewBox="0 0 100 140" width={cupW} height={cupH}>
          <defs>
            <clipPath id={`cup-${player}`}>
              <path d="M20 30 L80 30 L72 130 Q50 138 28 130 Z" />
            </clipPath>
          </defs>
          {/* Straw — drawn FIRST so the glass rim/liquid sit on top of the
              bottom portion, leaving only the bent top visible. */}
          <path
            d={strawPath}
            fill="none"
            stroke="oklch(0.55 0.18 350)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={strawPath}
            fill="none"
            stroke="oklch(0.88 0.18 350)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* glass */}
          <path
            d="M20 30 L80 30 L72 130 Q50 138 28 130 Z"
            fill="oklch(1 0 0 / 0.55)"
            stroke="oklch(0.7 0.05 220)"
            strokeWidth="2"
          />
          {/* liquid */}
          <g clipPath={`url(#cup-${player})`}>
            <rect
              x="0"
              y={140 - (fillPct / 100) * 105}
              width="100"
              height="140"
              fill={fruitColor}
              style={{ transition: "y 0.6s cubic-bezier(.34,1.56,.64,1)" }}
            />
            {/* bubbles */}
            {fillPct > 5 &&
              [0, 1, 2].map((i) => (
                <circle
                  key={i}
                  cx={30 + i * 18}
                  cy={140 - (fillPct / 100) * 105 + 10 + i * 6}
                  r={3 - i * 0.5}
                  fill="white"
                  opacity="0.7"
                />
              ))}
          </g>
          {/* rim */}
          <ellipse cx="50" cy="30" rx="30" ry="5" fill="oklch(1 0 0 / 0.7)" stroke="oklch(0.7 0.05 220)" strokeWidth="2" />
        </svg>
        {/* Half-moon garnish: a fruit slice clipped in half, hooked onto
            the rim on the side facing the center of the screen. */}
        <div
          aria-hidden
          className="absolute pointer-events-none"
          style={{
            top: cupH * 0.18,
            [garnishSide]: -garnishSize * 0.45,
            width: garnishSize,
            height: garnishSize,
            // Clip away the half that would float outside the rim, leaving
            // a clean crescent that visually rests on the glass edge.
            clipPath:
              garnishSide === "right" ? "inset(0 50% 0 0)" : "inset(0 0 0 50%)",
            filter: "drop-shadow(0 2px 3px oklch(0 0 0 / 0.25))",
          }}
        >
          <FruitSlice fruit={fruit} size={garnishSize} />
        </div>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: max }).map((_, i) => (
          <div
            key={i}
            className={`${dotSize} rounded-full ${
              i < score ? "bg-accent shadow" : "bg-white/60 border border-border"
            }`}
          />
        ))}
      </div>
      <div className={`text-display ${compact ? "text-[10px]" : "text-sm"} text-foreground/70`}>{score}/{max} smoothies</div>
    </div>
  );
}