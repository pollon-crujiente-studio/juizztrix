interface Props {
  /** Color de las líneas (acepta cualquier valor CSS color, incl. var(--...)). */
  color?: string;
  /** Número de rayos. */
  count?: number;
  /** Tamaño del SVG (cuadrado, en px). */
  size?: number;
  /** Duración de la rotación completa (segundos). */
  speed?: number;
  /** Sentido de giro. */
  reverse?: boolean;
  /** Grosor de las líneas. */
  thickness?: number;
  /** Radio interior (% sobre 100). */
  innerRadius?: number;
  /** Radio exterior (% sobre 100). */
  outerRadius?: number;
  className?: string;
}

/**
 * "Radiation lines" — rayos radiales que rotan alrededor de un punto central,
 * para resaltar elementos elegidos / activos. Pensado para envolver una fruta
 * o un vaso (se posiciona en absoluto sobre el elemento padre).
 */
export default function RadiationLines({
  color = "var(--accent)",
  count = 12,
  size = 1400,
  speed = 6,
  reverse = false,
  thickness = 3,
  innerRadius = 42,
  outerRadius = 50,
  className = "",
}: Props) {
  const lines = Array.from({ length: count }).map((_, i) => {
    const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
    const x1 = 50 + Math.cos(ang) * innerRadius;
    const y1 = 50 + Math.sin(ang) * innerRadius;
    const x2 = 50 + Math.cos(ang) * outerRadius;
    const y2 = 50 + Math.sin(ang) * outerRadius;
    return (
      <line
        key={i}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={thickness}
        strokeLinecap="round"
        opacity={i % 2 === 0 ? 0.95 : 0.55}
      />
    );
  });

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`pointer-events-none ${className}`}
      aria-hidden
      style={{
        animation: `radiation-spin ${speed}s linear infinite${reverse ? " reverse" : ""}`,
        willChange: "transform",
        transform: "translateZ(0)",
      }}
    >
      {lines}
    </svg>
  );
}
