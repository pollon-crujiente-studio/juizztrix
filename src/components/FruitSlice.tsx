import type { FruitId } from "@/game/types";

interface Props {
  fruit: FruitId;
  size?: number;
  className?: string;
  faded?: boolean;
}

const STYLES: Record<
  FruitId,
  { rind: string; flesh: string; flesh2: string; seed?: string; label: string }
> = {
  orange: { rind: "var(--fruit-orange-dark)", flesh: "var(--fruit-orange)", flesh2: "oklch(0.88 0.14 70)", seed: "oklch(0.95 0.06 80)", label: "Naranja" },
  kiwi: { rind: "oklch(0.45 0.1 100)", flesh: "var(--fruit-kiwi)", flesh2: "oklch(0.88 0.14 130)", seed: "oklch(0.2 0.04 240)", label: "Kiwi" },
  watermelon: { rind: "var(--fruit-kiwi-dark)", flesh: "var(--fruit-watermelon)", flesh2: "oklch(0.85 0.18 20)", seed: "oklch(0.2 0.05 260)", label: "Sandía" },
  lemon: { rind: "var(--fruit-lemon-dark)", flesh: "var(--fruit-lemon)", flesh2: "oklch(0.97 0.1 100)", seed: "oklch(0.97 0.08 95)", label: "Limón" },
  melon: { rind: "oklch(0.6 0.14 60)", flesh: "oklch(0.78 0.16 55)", flesh2: "oklch(0.86 0.14 65)", seed: "oklch(0.95 0.05 80)", label: "Melón" },
  grapefruit: { rind: "var(--fruit-grapefruit-dark)", flesh: "var(--fruit-grapefruit)", flesh2: "oklch(0.88 0.12 25)", seed: "oklch(0.95 0.06 30)", label: "Pomelo" },
  dragon: { rind: "oklch(0.45 0.18 350)", flesh: "oklch(0.92 0.04 300)", flesh2: "oklch(0.7 0.22 350)", seed: "oklch(0.2 0.02 280)", label: "Fruta del Dragón" },
  rainbow: { rind: "oklch(0.5 0.05 280)", flesh: "oklch(0.92 0.05 320)", flesh2: "oklch(0.85 0.1 200)", label: "Sorbete Arcoíris" },
};

export function fruitLabel(f: FruitId) {
  return STYLES[f].label;
}

export function fruitColor(f: FruitId) {
  return STYLES[f].flesh;
}

export default function FruitSlice({ fruit, size = 48, className = "", faded }: Props) {
  const s = STYLES[fruit];
  // Special-case the two new exclusive sprites.
  if (fruit === "dragon") {
    return <DragonFruit size={size} className={className} faded={faded} />;
  }
  if (fruit === "rainbow") {
    return <RainbowSherbet size={size} className={className} faded={faded} />;
  }
  const r = 50;
  // wedges
  const wedges = [];
  // Melon and watermelon are drawn without radial wedges (single flesh disk).
  const noWedges = fruit === "watermelon" || fruit === "melon";
  const segments = noWedges ? 1 : 8;
  for (let i = 0; i < segments; i++) {
    const a1 = (i / segments) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 1) / segments) * Math.PI * 2 - Math.PI / 2;
    const innerR = noWedges ? 0 : 8;
    const x1 = 50 + Math.cos(a1) * innerR;
    const y1 = 50 + Math.sin(a1) * innerR;
    const x2 = 50 + Math.cos(a1) * (r - 12);
    const y2 = 50 + Math.sin(a1) * (r - 12);
    const x3 = 50 + Math.cos(a2) * (r - 12);
    const y3 = 50 + Math.sin(a2) * (r - 12);
    const x4 = 50 + Math.cos(a2) * innerR;
    const y4 = 50 + Math.sin(a2) * innerR;
    wedges.push(
      <path
        key={i}
        d={`M${x1},${y1} L${x2},${y2} A${r - 12},${r - 12} 0 0 1 ${x3},${y3} L${x4},${y4} Z`}
        fill={i % 2 === 0 ? s.flesh : s.flesh2}
        stroke={s.rind}
        strokeWidth="1.2"
      />,
    );
  }

  // seeds for watermelon / kiwi / melon
  const seeds = [];
  if (fruit === "watermelon" || fruit === "kiwi" || fruit === "melon") {
    const count = fruit === "watermelon" ? 6 : fruit === "melon" ? 10 : 12;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      // Melon: clustered tightly around the center.
      const rr =
        fruit === "melon"
          ? (i % 2 === 0 ? 5 : 9)
          : 22;
      const sx = 50 + Math.cos(ang) * rr;
      const sy = 50 + Math.sin(ang) * rr;
      seeds.push(
        <ellipse
          key={i}
          cx={sx}
          cy={sy}
          rx={fruit === "watermelon" ? 2.5 : fruit === "melon" ? 1.4 : 1.6}
          ry={fruit === "watermelon" ? 4 : fruit === "melon" ? 2.2 : 2.4}
          fill={s.seed}
          transform={`rotate(${(ang * 180) / Math.PI + 90} ${sx} ${sy})`}
        />,
      );
    }
  }

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.18))" }}
      aria-label={s.label}
    >
      <circle cx="50" cy="50" r={r - 2} fill={s.rind} />
      <circle cx="50" cy="50" r={r - 8} fill={s.flesh} />
      <g>{wedges}</g>
      {!noWedges && <circle cx="50" cy="50" r="6" fill={s.flesh2} stroke={s.rind} strokeWidth="1" />}
      <g>{seeds}</g>
      {/* highlight */}
      <ellipse cx="36" cy="30" rx="14" ry="7" fill="white" opacity="0.55" />
      <ellipse cx="30" cy="26" rx="5" ry="2.5" fill="white" opacity="0.85" />
    </svg>
  );
}