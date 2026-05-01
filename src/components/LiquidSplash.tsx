interface Props {
  color: string;
  size?: number;
}

/**
 * Renders a liquid burst: a colored ring + a handful of droplets that fly
 * outwards. Color should be a CSS color (hex / oklch / var()).
 */
export default function LiquidSplash({ color, size = 80 }: Props) {
  const droplets = Array.from({ length: 10 });
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      style={{ width: size, height: size, margin: "auto" }}
      aria-hidden
    >
      {/* central glow ring */}
      <div
        className="absolute rounded-full"
        style={{
          width: "70%",
          height: "70%",
          background: `radial-gradient(circle, ${color} 0%, color-mix(in oklab, ${color} 60%, white) 45%, transparent 75%)`,
          animation: "liquid-burst 0.6s ease-out forwards",
          mixBlendMode: "multiply",
        }}
      />
      {/* outer ring */}
      <div
        className="absolute rounded-full"
        style={{
          width: "70%",
          height: "70%",
          border: `3px solid ${color}`,
          animation: "liquid-burst 0.7s ease-out 0.05s forwards",
        }}
      />
      {droplets.map((_, i) => {
        const ang = (i / droplets.length) * Math.PI * 2;
        const dist = 28 + (i % 3) * 8;
        const dx = Math.cos(ang) * dist;
        const dy = Math.sin(ang) * dist;
        const r = 4 + (i % 4) * 2;
        return (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              width: r,
              height: r,
              background: color,
              boxShadow: `inset -1px -1px 2px color-mix(in oklab, ${color} 60%, black), 0 0 4px ${color}`,
              ["--dx" as any]: `${dx}px`,
              ["--dy" as any]: `${dy}px`,
              animation: `droplet-fly 0.6s cubic-bezier(.25,.7,.35,1) ${i * 0.015}s forwards`,
            }}
          />
        );
      })}
    </div>
  );
}