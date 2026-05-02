import type { Player } from "@/game/types";
import RadiationLines from "./RadiationLines";

interface Props {
  player: Player;
  score: number;
  max: number;
  active: boolean;
  fruitColor: string;
  name: string;
  /** Compact size for tight portrait/mobile layouts. */
  compact?: boolean;
}

export default function SmoothieCup({ player, score, max, active, fruitColor, name, compact = false }: Props) {
  const fillPct = Math.min(100, (score / max) * 100);
  const cupW = compact ? 54 : 78;
  const cupH = compact ? 76 : 110;
  const radSize = compact ? 104 : 150;
  const radInner = compact ? 30 : 44;
  const radOuter = compact ? 36 : 52;
  const dotSize = compact ? "w-1.5 h-1.5" : "w-2.5 h-2.5";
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
          {/* straw */}
          <rect x="55" y="10" width="6" height="40" rx="2" fill="oklch(0.85 0.18 350)" stroke="oklch(0.5 0.15 350)" strokeWidth="1" />
          {/* rim */}
          <ellipse cx="50" cy="30" rx="30" ry="5" fill="oklch(1 0 0 / 0.7)" stroke="oklch(0.7 0.05 220)" strokeWidth="2" />
        </svg>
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