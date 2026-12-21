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

const INK = "var(--comic-ink, oklch(0.23 0.035 245))";
const PAPER = "var(--comic-paper, oklch(0.97 0.035 90))";
const GLASS_TINT = "oklch(0.96 0.03 200)";
const GLASS = "M20 30 L80 30 L72 130 Q50 138 28 130 Z";
/** Surf-wave surface of the smoothie, drawn at y = 0 and moved with a transform. */
const WAVE = "M-10 0 Q0 -6 10 0 T30 0 T50 0 T70 0 T90 0 T110 0";

export default function SmoothieCup({ player, score, max, active, fruitColor, name, fruit, compact = false }: Props) {
  const fillPct = Math.min(100, (score / max) * 100);
  const cupW = compact ? 54 : 78;
  const cupH = compact ? 76 : 110;
  const radSize = compact ? 104 : 150;
  const radInner = compact ? 30 : 44;
  const radOuter = compact ? 36 : 52;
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
  const pipSize = compact ? 9 : 14;
  // Liquid surface, in viewBox units. Moved with a transform (never `y`)
  // so filling the glass stays on the compositor.
  const liquidTop = 140 - (fillPct / 100) * 105;
  return (
    <div
      className={`flex flex-col items-center ${compact ? "gap-1" : "gap-2"} transition-all ${
        active ? "scale-105" : "opacity-70"
      }`}
    >
      <div
        className={`cup-tag text-display ${compact ? "text-[10px] px-2 py-0.5" : "text-base px-3 py-1"}`}
        data-active={active}
        data-player={player}
        data-compact={compact}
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
        <svg viewBox="0 0 100 140" width={cupW} height={cupH} className="relative overflow-visible">
          <defs>
            <clipPath id={`cup-${player}`}>
              <path d={GLASS} />
            </clipPath>
          </defs>
          {/* hard comic shadow */}
          <path d={GLASS} transform="translate(5 4)" fill={INK} />
          {/* opaque glass body, so the shadow never greys the glass */}
          <path d={GLASS} fill={GLASS_TINT} />
          {/* Retro paper straw: ink tube, colour, then candy stripes.
              Drawn before the glass so the lower part reads as inside it. */}
          <path d={strawPath} fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <path d={strawPath} fill="none" stroke="var(--primary)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d={strawPath} fill="none" stroke={PAPER} strokeWidth="6" strokeDasharray="5 7" strokeLinejoin="round" />
          {/* frosted veil: the part of the straw below the rim reads as inside */}
          <path d={GLASS} fill={GLASS_TINT} fillOpacity="0.55" />
          <g clipPath={`url(#cup-${player})`}>
            {/* liquid with a surf-wave surface, foam and bubbles */}
            <g
              style={{
                transform: `translate3d(0, ${liquidTop}px, 0)`,
                transition: "transform 0.6s cubic-bezier(.34,1.56,.64,1)",
              }}
            >
              <path d={`${WAVE} V150 H-10 Z`} fill={fruitColor} />
              <path d={WAVE} transform="translate(0 4.5)" fill="none" stroke="white" strokeWidth="4" opacity="0.8" />
              <path d={WAVE} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
              <circle cx="34" cy="20" r="4" fill="white" stroke={INK} strokeWidth="1.5" opacity="0.9" />
              <circle cx="58" cy="32" r="3" fill="white" stroke={INK} strokeWidth="1.5" opacity="0.9" />
              <circle cx="44" cy="46" r="2.2" fill="white" stroke={INK} strokeWidth="1.3" opacity="0.9" />
            </g>
            {/* cel shade down the right wall */}
            <path d="M68 30 L84 30 L76 136 L60 136 Z" fill={INK} opacity="0.16" />
            {/* comic glass shine */}
            <path d="M31 42 L34 92" stroke="white" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
            <path d="M40 42 L41 60" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
          </g>
          {/* ink outline */}
          <path d={GLASS} fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          {/* condensation drops */}
          <path d="M62 78 q4 6 0 9 q-4 -3 0 -9Z M67 104 q3 5 0 7 q-3 -2 0 -7Z" fill="white" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          {/* rim */}
          <ellipse cx="50" cy="30" rx="30" ry="5" fill={PAPER} fillOpacity="0.85" stroke={INK} strokeWidth="3.5" />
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
          }}
        >
          <FruitSlice fruit={fruit} size={garnishSize} />
          {/* inked cut edge */}
          <span
            className="absolute top-[6%] h-[86%] w-[2px]"
            style={{ background: INK, [garnishSide === "right" ? "right" : "left"]: "50%" }}
          />
        </div>
      </div>
      <div className="flex items-center gap-1" aria-label={`${score} de ${max} smoothies`} role="img">
        {Array.from({ length: max }).map((_, i) => (
          <svg key={i} viewBox="0 0 20 24" width={pipSize} height={pipSize * 1.2} aria-hidden>
            <path
              d="M10 2 Q17 11 17 15.5 A7 7 0 0 1 3 15.5 Q3 11 10 2Z"
              fill={i < score ? fruitColor : PAPER}
              fillOpacity={i < score ? 1 : 0.6}
              stroke={INK}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {i < score && <path d="M7 14 q0 4 3 5" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" />}
          </svg>
        ))}
      </div>
      <div className={`cup-count text-display ${compact ? "text-[10px]" : "text-sm"}`}>{score}/{max} smoothies</div>
    </div>
  );
}
