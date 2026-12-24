import { useEffect, useState } from "react";

/**
 * Fullscreen colored fireworks for the game finale.
 * Continuously launches rockets that rise and burst into colored particles.
 */

interface Rocket {
  id: number;
  /** Starting x in vw */
  startX: number;
  /** Apex offsets (CSS px-ish, applied as vw/vh-relative inline values) */
  riseX: number; // vw
  riseY: number; // vh (negative)
  color: string;
  delay: number;
}

const COLORS = [
  "oklch(0.85 0.22 30)", // orange-red
  "oklch(0.9 0.2 90)",   // gold
  "oklch(0.85 0.22 350)", // pink
  "oklch(0.85 0.2 200)", // cyan
  "oklch(0.85 0.2 140)", // green
  "oklch(0.85 0.22 290)", // violet
];

const RISE_MS = 1000;
const BURST_MS = 1400;

// Shared by every mount so a remount can never reuse a rocket id.
let id = 0;

export default function Fireworks() {
  const [rockets, setRockets] = useState<Rocket[]>([]);

  useEffect(() => {
    let mounted = true;
    const launch = () => {
      if (!mounted) return;
      const n = 1 + Math.floor(Math.random() * 2); // 1-2 at a time
      const fresh: Rocket[] = [];
      for (let i = 0; i < n; i++) {
        fresh.push({
          id: id++,
          startX: 10 + Math.random() * 80,
          riseX: (Math.random() - 0.5) * 14,
          riseY: -(40 + Math.random() * 35),
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          delay: Math.random() * 200,
        });
      }
      setRockets((r) => [...r, ...fresh]);
      // Cleanup after the full animation finishes.
      setTimeout(() => {
        if (!mounted) return;
        const ids = new Set(fresh.map((f) => f.id));
        setRockets((r) => r.filter((x) => !ids.has(x.id)));
      }, RISE_MS + BURST_MS + 400);
    };
    launch();
    const iv = setInterval(launch, 650);
    return () => {
      mounted = false;
      clearInterval(iv);
    };
  }, []);

  return (
    <div aria-hidden className="fixed inset-0 pointer-events-none z-30 overflow-hidden">
      {rockets.map((r) => (
        <Rocket key={r.id} rocket={r} />
      ))}
    </div>
  );
}

function Rocket({ rocket }: { rocket: Rocket }) {
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setBurst(true), RISE_MS + rocket.delay);
    return () => clearTimeout(t);
  }, [rocket.delay]);

  // Particles: 18 directions
  const particles = Array.from({ length: 22 }).map((_, i) => {
    const angle = (i / 22) * Math.PI * 2;
    const dist = 90 + Math.random() * 80; // px
    return {
      i,
      bx: Math.cos(angle) * dist,
      by: Math.sin(angle) * dist,
    };
  });

  // Apex position (where the rocket bursts).
  const apexLeft = `calc(${rocket.startX}vw + ${rocket.riseX}vw)`;
  const apexTop = `calc(85vh + ${rocket.riseY}vh)`;

  return (
    <>
      {!burst && (
        <div
          className="absolute fw-rocket"
          style={{
            left: `${rocket.startX}vw`,
            top: "88vh",
            animationDelay: `${rocket.delay}ms`,
            // CSS vars consumed by rocket-rise keyframes
            ["--rx" as string]: `${rocket.riseX}vw`,
            ["--ry" as string]: `${rocket.riseY}vh`,
          } as React.CSSProperties}
        >
          <div
            style={{
              width: 6,
              height: 14,
              borderRadius: "50%",
              background: rocket.color,
              boxShadow: `0 0 12px ${rocket.color}, 0 8px 14px ${rocket.color}`,
            }}
          />
        </div>
      )}
      {burst && (
        <div
          className="absolute"
          style={{ left: apexLeft, top: apexTop }}
        >
          {/* Central flash */}
          <div
            className="absolute fw-flash"
            style={{
              left: -30,
              top: -30,
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${rocket.color} 0%, transparent 70%)`,
            }}
          />
          {particles.map((p) => (
            <div
              key={p.i}
              className="absolute fw-particle"
              style={{
                left: 0,
                top: 0,
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: rocket.color,
                boxShadow: `0 0 8px ${rocket.color}`,
                ["--bx" as string]: `${p.bx}px`,
                ["--by" as string]: `${p.by}px`,
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}
    </>
  );
}