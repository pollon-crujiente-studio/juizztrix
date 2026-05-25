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
  kiwi: { rind: "oklch(0.4 0.08 95)", flesh: "oklch(0.82 0.16 135)", flesh2: "oklch(0.92 0.04 135)", seed: "oklch(0.2 0.04 240)", label: "Kiwi" },
  watermelon: { rind: "var(--fruit-kiwi-dark)", flesh: "var(--fruit-watermelon)", flesh2: "oklch(0.85 0.18 20)", seed: "oklch(0.2 0.05 260)", label: "Sandía" },
  lemon: { rind: "var(--fruit-lemon-dark)", flesh: "var(--fruit-lemon)", flesh2: "oklch(0.97 0.1 100)", seed: "oklch(0.97 0.08 95)", label: "Limón" },
  melon: { rind: "oklch(0.5 0.14 145)", flesh: "oklch(0.88 0.13 140)", flesh2: "oklch(0.94 0.08 140)", seed: "oklch(0.95 0.05 80)", label: "Melón" },
  grapefruit: { rind: "var(--fruit-grapefruit-dark)", flesh: "var(--fruit-grapefruit)", flesh2: "oklch(0.88 0.12 25)", seed: "oklch(0.95 0.06 30)", label: "Pomelo" },
  lime: { rind: "oklch(0.45 0.13 140)", flesh: "oklch(0.86 0.18 135)", flesh2: "oklch(0.94 0.14 130)", seed: "oklch(0.95 0.05 110)", label: "Lima" },
  pineapple: { rind: "oklch(0.55 0.13 80)", flesh: "oklch(0.9 0.18 95)", flesh2: "oklch(0.95 0.12 95)", label: "Piña" },
  peach: { rind: "oklch(0.55 0.16 35)", flesh: "oklch(0.86 0.13 50)", flesh2: "oklch(0.92 0.1 55)", label: "Melocotón" },
  banana: { rind: "oklch(0.85 0.16 95)", flesh: "oklch(0.95 0.1 95)", flesh2: "oklch(0.97 0.06 95)", label: "Plátano" },
  mango: { rind: "oklch(0.55 0.15 55)", flesh: "oklch(0.85 0.18 75)", flesh2: "oklch(0.92 0.16 85)", label: "Mango" },
  avocado: { rind: "oklch(0.25 0.05 145)", flesh: "oklch(0.85 0.12 120)", flesh2: "oklch(0.92 0.1 115)", label: "Aguacate" },
  dragon: { rind: "oklch(0.45 0.18 350)", flesh: "oklch(0.92 0.04 300)", flesh2: "oklch(0.7 0.22 350)", seed: "oklch(0.2 0.02 280)", label: "Fruta del Dragón" },
  rainbow: { rind: "oklch(0.5 0.05 280)", flesh: "oklch(0.92 0.05 320)", flesh2: "oklch(0.85 0.1 200)", label: "Sorbete Arcoíris" },
  coconut: { rind: "oklch(0.32 0.04 50)", flesh: "oklch(0.97 0.01 80)", flesh2: "oklch(0.92 0.02 80)", label: "Coco" },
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
  if (fruit === "coconut") {
    return <Coconut size={size} className={className} faded={faded} />;
  }
  if (fruit === "pineapple") return <Pineapple size={size} className={className} faded={faded} />;
  if (fruit === "peach") return <Peach size={size} className={className} faded={faded} />;
  if (fruit === "banana") return <Banana size={size} className={className} faded={faded} />;
  if (fruit === "mango") return <Mango size={size} className={className} faded={faded} />;
  if (fruit === "avocado") return <Avocado size={size} className={className} faded={faded} />;
  const r = 50;
  // wedges
  const wedges = [];
  // Watermelon, melon and kiwi are drawn without radial wedges (single flesh disk).
  const noWedges = fruit === "watermelon" || fruit === "melon" || fruit === "kiwi";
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
    const count = fruit === "watermelon" ? 6 : fruit === "melon" ? 10 : 14;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      // Kiwi/Melon: clustered near the center, watermelon: outer ring.
      const rr =
        fruit === "melon"
          ? (i % 2 === 0 ? 5 : 9)
          : fruit === "kiwi"
          ? 16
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

/* ---------------- DRAGON FRUIT ---------------- */
function DragonFruit({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.18))" }}
      aria-label="Fruta del Dragón"
    >
      {/* Outer pink rind */}
      <circle cx="50" cy="50" r="48" fill="oklch(0.7 0.22 350)" />
      <circle cx="50" cy="50" r="44" fill="oklch(0.78 0.2 355)" />
      {/* Green leaf "spikes" sprouting from the rind */}
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const cx = 50 + Math.cos(a) * 42;
        const cy = 50 + Math.sin(a) * 42;
        const rot = (a * 180) / Math.PI + 90;
        return (
          <path
            key={i}
            d="M0,-14 Q6,-4 0,8 Q-6,-4 0,-14 Z"
            transform={`translate(${cx} ${cy}) rotate(${rot})`}
            fill="oklch(0.7 0.18 145)"
            stroke="oklch(0.5 0.16 145)"
            strokeWidth="1"
          />
        );
      })}
      {/* White flesh */}
      <circle cx="50" cy="50" r="32" fill="oklch(0.97 0.02 320)" stroke="oklch(0.85 0.1 350)" strokeWidth="1.2" />
      {/* Black seeds dotted across the flesh */}
      {Array.from({ length: 28 }).map((_, i) => {
        // pseudo-random distribution
        const a = i * 2.399;
        const r = Math.sqrt((i + 0.5) / 28) * 28;
        const cx = 50 + Math.cos(a) * r;
        const cy = 50 + Math.sin(a) * r;
        return <ellipse key={i} cx={cx} cy={cy} rx="1.4" ry="2" fill="oklch(0.18 0.02 280)" />;
      })}
      {/* highlight */}
      <ellipse cx="38" cy="34" rx="10" ry="5" fill="white" opacity="0.55" />
    </svg>
  );
}

/* ---------------- RAINBOW SHERBET ---------------- */
function RainbowSherbet({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  const uid = "rb";
  const sparkles = [
    { x: 28, y: 30, d: 0 },
    { x: 70, y: 38, d: 0.6 },
    { x: 50, y: 68, d: 1.2 },
    { x: 36, y: 62, d: 1.8 },
    { x: 64, y: 58, d: 0.3 },
    { x: 44, y: 40, d: 1.5 },
  ];
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.2))" }}
      aria-label="Sorbete Arcoíris"
    >
      <defs>
        <clipPath id={`${uid}-scoop`}>
          <circle cx="50" cy="50" r="44" />
        </clipPath>
        <radialGradient id={`${uid}-red`} cx="20%" cy="20%" r="60%">
          <stop offset="0%" stopColor="oklch(0.78 0.22 25)" stopOpacity="1" />
          <stop offset="100%" stopColor="oklch(0.78 0.22 25)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-orange`} cx="80%" cy="25%" r="60%">
          <stop offset="0%" stopColor="oklch(0.85 0.2 60)" stopOpacity="1" />
          <stop offset="100%" stopColor="oklch(0.85 0.2 60)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-yellow`} cx="50%" cy="15%" r="55%">
          <stop offset="0%" stopColor="oklch(0.92 0.18 95)" stopOpacity="1" />
          <stop offset="100%" stopColor="oklch(0.92 0.18 95)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-green`} cx="80%" cy="75%" r="60%">
          <stop offset="0%" stopColor="oklch(0.82 0.2 145)" stopOpacity="1" />
          <stop offset="100%" stopColor="oklch(0.82 0.2 145)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-blue`} cx="20%" cy="80%" r="60%">
          <stop offset="0%" stopColor="oklch(0.75 0.18 230)" stopOpacity="1" />
          <stop offset="100%" stopColor="oklch(0.75 0.18 230)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-purple`} cx="50%" cy="85%" r="55%">
          <stop offset="0%" stopColor="oklch(0.72 0.2 305)" stopOpacity="1" />
          <stop offset="100%" stopColor="oklch(0.72 0.2 305)" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-blur`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <circle cx="50" cy="50" r="46" fill="oklch(0.97 0.02 80)" />
      <g clipPath={`url(#${uid}-scoop)`}>
        <g filter={`url(#${uid}-blur)`}>
          <rect x="0" y="0" width="100" height="100" fill={`url(#${uid}-red)`} />
          <rect x="0" y="0" width="100" height="100" fill={`url(#${uid}-orange)`} />
          <rect x="0" y="0" width="100" height="100" fill={`url(#${uid}-yellow)`} />
          <rect x="0" y="0" width="100" height="100" fill={`url(#${uid}-green)`} />
          <rect x="0" y="0" width="100" height="100" fill={`url(#${uid}-blue)`} />
          <rect x="0" y="0" width="100" height="100" fill={`url(#${uid}-purple)`} />
        </g>
        <path d="M0,28 Q50,8 100,28 L100,50 Q50,32 0,50 Z" fill="white" opacity="0.28" />
        {sparkles.map((p, i) => (
          <g
            key={i}
            transform={`translate(${p.x} ${p.y})`}
            style={{ animation: `rb-twinkle 1.6s ease-in-out ${p.d}s infinite`, transformOrigin: "center" }}
          >
            <path d="M0,-5 L1.2,-1.2 L5,0 L1.2,1.2 L0,5 L-1.2,1.2 L-5,0 L-1.2,-1.2 Z" fill="white" />
          </g>
        ))}
      </g>
      <circle cx="50" cy="50" r="46" fill="none" stroke="oklch(0.5 0.05 280)" strokeWidth="1.5" />
    </svg>
  );
}

/* ---------------- COCONUT ---------------- */
function Coconut({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  const uid = "co";
  // Pseudo-random fiber strokes on the husk.
  const fibers = Array.from({ length: 14 }).map((_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r1 = 36 + ((i * 7) % 5);
    const r2 = 47;
    return {
      x1: 50 + Math.cos(a) * r1,
      y1: 50 + Math.sin(a) * r1,
      x2: 50 + Math.cos(a) * r2,
      y2: 50 + Math.sin(a) * r2,
    };
  });
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.28))" }}
      aria-label="Coco"
    >
      <defs>
        <radialGradient id={`${uid}-husk`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="oklch(0.55 0.07 55)" />
          <stop offset="55%" stopColor="oklch(0.4 0.06 50)" />
          <stop offset="100%" stopColor="oklch(0.22 0.04 45)" />
        </radialGradient>
        <radialGradient id={`${uid}-meat`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="oklch(0.99 0.005 80)" />
          <stop offset="100%" stopColor="oklch(0.9 0.02 80)" />
        </radialGradient>
      </defs>
      {/* husk outer */}
      <circle cx="50" cy="50" r="48" fill={`url(#${uid}-husk)`} />
      {/* fiber strokes */}
      <g stroke="oklch(0.18 0.03 40)" strokeWidth="0.8" strokeLinecap="round" opacity="0.6">
        {fibers.map((f, i) => (
          <line key={i} x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} />
        ))}
      </g>
      {/* inner shell ring */}
      <circle cx="50" cy="50" r="34" fill="oklch(0.28 0.04 45)" />
      {/* white meat */}
      <circle cx="50" cy="50" r="30" fill={`url(#${uid}-meat)`} />
      {/* three "eyes" of the coconut */}
      <circle cx="42" cy="44" r="2.6" fill="oklch(0.22 0.04 45)" />
      <circle cx="58" cy="44" r="2.6" fill="oklch(0.22 0.04 45)" />
      <circle cx="50" cy="58" r="2.6" fill="oklch(0.22 0.04 45)" />
      {/* highlight */}
      <ellipse cx="38" cy="32" rx="11" ry="5" fill="white" opacity="0.4" />
      <ellipse cx="32" cy="28" rx="4" ry="2" fill="white" opacity="0.7" />
    </svg>
  );
}

/* ---------------- PINEAPPLE ---------------- */
function Pineapple({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  // Cross-section: yellow disk with brown rind and diamond hatch pattern.
  const lines = [];
  for (let i = -4; i <= 4; i++) {
    lines.push(<line key={`a${i}`} x1={20} y1={50 + i * 8} x2={80} y2={50 + i * 8 + 24} stroke="oklch(0.4 0.1 60)" strokeWidth="1" opacity="0.55" />);
    lines.push(<line key={`b${i}`} x1={20} y1={50 + i * 8 + 24} x2={80} y2={50 + i * 8} stroke="oklch(0.4 0.1 60)" strokeWidth="1" opacity="0.55" />);
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.2))" }} aria-label="Piña">
      <defs><clipPath id="pn-c"><circle cx="50" cy="50" r="40" /></clipPath></defs>
      <circle cx="50" cy="50" r="48" fill="oklch(0.55 0.13 80)" />
      <circle cx="50" cy="50" r="44" fill="oklch(0.7 0.16 88)" />
      <circle cx="50" cy="50" r="40" fill="oklch(0.9 0.18 95)" />
      <g clipPath="url(#pn-c)">{lines}</g>
      <circle cx="50" cy="50" r="6" fill="oklch(0.95 0.12 95)" stroke="oklch(0.5 0.12 70)" strokeWidth="1" />
      <ellipse cx="38" cy="34" rx="10" ry="5" fill="white" opacity="0.5" />
    </svg>
  );
}

/* ---------------- PEACH ---------------- */
function Peach({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.2))" }} aria-label="Melocotón">
      <defs>
        <radialGradient id="pc-g" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="oklch(0.92 0.1 50)" />
          <stop offset="60%" stopColor="oklch(0.82 0.16 35)" />
          <stop offset="100%" stopColor="oklch(0.65 0.18 25)" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#pc-g)" />
      {/* crease */}
      <path d="M50,4 Q44,30 50,50 Q56,70 50,96" stroke="oklch(0.55 0.16 25)" strokeWidth="1.6" fill="none" opacity="0.55" />
      {/* pit */}
      <ellipse cx="50" cy="50" rx="14" ry="18" fill="oklch(0.4 0.08 35)" />
      <ellipse cx="50" cy="50" rx="10" ry="14" fill="oklch(0.55 0.1 40)" />
      {/* pit texture grooves */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <line key={i} x1={50 + Math.cos(a) * 3} y1={50 + Math.sin(a) * 4} x2={50 + Math.cos(a) * 9} y2={50 + Math.sin(a) * 13} stroke="oklch(0.35 0.08 35)" strokeWidth="0.8" />;
      })}
      <ellipse cx="36" cy="30" rx="11" ry="5" fill="white" opacity="0.45" />
    </svg>
  );
}

/* ---------------- BANANA ---------------- */
function Banana({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  // Cross-section disk: pale yellow with 3 black seed dots in a triangle.
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.2))" }} aria-label="Plátano">
      <circle cx="50" cy="50" r="48" fill="oklch(0.78 0.16 95)" />
      <circle cx="50" cy="50" r="44" fill="oklch(0.9 0.14 95)" />
      <circle cx="50" cy="50" r="38" fill="oklch(0.96 0.08 95)" />
      {/* radial creamy lines */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <line key={i} x1={50 + Math.cos(a) * 8} y1={50 + Math.sin(a) * 8} x2={50 + Math.cos(a) * 36} y2={50 + Math.sin(a) * 36} stroke="oklch(0.88 0.1 95)" strokeWidth="0.8" opacity="0.7" />;
      })}
      {/* 3 seed dots */}
      <circle cx="50" cy="40" r="2" fill="oklch(0.2 0.02 60)" />
      <circle cx="42" cy="55" r="2" fill="oklch(0.2 0.02 60)" />
      <circle cx="58" cy="55" r="2" fill="oklch(0.2 0.02 60)" />
      <ellipse cx="38" cy="32" rx="11" ry="5" fill="white" opacity="0.55" />
    </svg>
  );
}

/* ---------------- MANGO ---------------- */
function Mango({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.2))" }} aria-label="Mango">
      <defs>
        <radialGradient id="mg-g" cx="30%" cy="25%" r="80%">
          <stop offset="0%" stopColor="oklch(0.93 0.18 95)" />
          <stop offset="55%" stopColor="oklch(0.82 0.2 70)" />
          <stop offset="100%" stopColor="oklch(0.6 0.2 40)" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#mg-g)" />
      {/* blush */}
      <ellipse cx="70" cy="68" rx="22" ry="14" fill="oklch(0.55 0.22 25)" opacity="0.55" />
      {/* large flat pit */}
      <ellipse cx="50" cy="52" rx="18" ry="22" fill="oklch(0.88 0.06 90)" stroke="oklch(0.55 0.1 70)" strokeWidth="1.2" />
      {/* fibrous lines on pit */}
      {Array.from({ length: 6 }).map((_, i) => (
        <line key={i} x1={50} y1={32 + i * 7} x2={50 + ((i % 2) ? 16 : -16)} y2={36 + i * 7} stroke="oklch(0.55 0.1 70)" strokeWidth="0.7" opacity="0.7" />
      ))}
      <ellipse cx="36" cy="30" rx="11" ry="5" fill="white" opacity="0.5" />
    </svg>
  );
}

/* ---------------- AVOCADO ---------------- */
function Avocado({ size, className, faded }: { size: number; className?: string; faded?: boolean }) {
  // Cross-section: dark green skin ring, light green flesh, large brown pit.
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className}
      style={{ opacity: faded ? 0.5 : 1, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.22))" }} aria-label="Aguacate">
      <circle cx="50" cy="50" r="48" fill="oklch(0.25 0.05 145)" />
      <circle cx="50" cy="50" r="44" fill="oklch(0.38 0.08 140)" />
      <circle cx="50" cy="50" r="40" fill="oklch(0.85 0.13 120)" />
      <circle cx="50" cy="50" r="34" fill="oklch(0.92 0.12 115)" />
      {/* brown pit */}
      <circle cx="50" cy="50" r="18" fill="oklch(0.45 0.1 55)" />
      <circle cx="50" cy="50" r="15" fill="oklch(0.55 0.13 55)" />
      {/* highlight on pit */}
      <ellipse cx="44" cy="44" rx="5" ry="3" fill="white" opacity="0.35" />
      <ellipse cx="38" cy="32" rx="11" ry="5" fill="white" opacity="0.4" />
    </svg>
  );
}