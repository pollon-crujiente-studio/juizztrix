import { useRef } from "react";
import type { FruitId } from "@/game/types";
import FruitSlice, { fruitColor, fruitLabel } from "@/components/FruitSlice";
import LiquidSplash from "@/components/LiquidSplash";
import RadiationLines from "@/components/RadiationLines";
import { ALL_FRUITS } from "@/components/game/constants";

export function NameField({
  color,
  label,
  value,
  onChange,
}: {
  color: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/70 hover:bg-white transition-colors shadow-inner cursor-text border-2 border-dashed border-foreground/15 focus-within:border-solid focus-within:border-accent">
      <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} />
      <span className="text-display text-[11px] uppercase tracking-wider opacity-60 shrink-0">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={24}
        placeholder="Tu nombre…"
        className="text-display text-base md:text-lg bg-transparent outline-none flex-1 min-w-0"
      />
      <span aria-hidden className="text-foreground/40 text-sm">✏️</span>
    </label>
  );
}

export function FruitPicker({
  title,
  color,
  value,
  other,
  onChange,
  bursting,
  nameValue,
  onNameChange,
  nameLabel,
  readOnlyName,
}: {
  title?: string;
  color: string;
  value: FruitId;
  other?: FruitId;
  onChange: (f: FruitId) => void;
  bursting?: boolean;
  nameValue?: string;
  onNameChange?: (v: string) => void;
  nameLabel?: string;
  readOnlyName?: boolean;
}) {
  const fruits = ALL_FRUITS;
  const currentIdx = Math.max(0, fruits.indexOf(value));
  const change = (dir: 1 | -1) => {
    const n = fruits.length;
    for (let step = 1; step <= n; step++) {
      const idx = (currentIdx + dir * step + n * step) % n;
      const f = fruits[idx];
      if (other === undefined || f !== other) {
        onChange(f);
        return;
      }
    }
  };
  // Touch / pointer swipe support for mobile.
  const touchRef = useRef<{ x: number; y: number; handled: boolean } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY, handled: false };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (!touchRef.current || touchRef.current.handled) return;
    const t = e.touches[0];
    const dx = t.clientX - touchRef.current.x;
    const dy = t.clientY - touchRef.current.y;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      change(dx < 0 ? 1 : -1);
      touchRef.current.handled = true;
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); change(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); change(1); }
  };

  // Build a circular 3D ring around the current selection.
  // Show up to 7 nearest fruits; each fruit appears at most once.
  const n = fruits.length;
  const visibleCount = Math.min(7, n);
  const half = Math.floor(visibleCount / 2);
  const ring: { fruit: FruitId; off: number }[] = [];
  for (let off = -half; off <= half; off++) {
    const idx = ((currentIdx + off) % n + n) % n;
    ring.push({ fruit: fruits[idx], off });
  }
  const angleStep = 28; // degrees between items on the ring
  const radius = 120; // px (depth of ring)

  return (
    <div className="glass-board rounded-3xl p-2 md:p-4">
      {nameValue !== undefined && onNameChange && !readOnlyName ? (
        <label className="flex items-center gap-2 px-3 py-1.5 mb-2 rounded-2xl bg-white/70 hover:bg-white transition-colors shadow-inner cursor-text border-2 border-dashed border-foreground/15 focus-within:border-solid focus-within:border-accent">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} />
          <span className="text-display text-[10px] uppercase tracking-wider opacity-60 shrink-0">
            {nameLabel}
          </span>
          <input
            value={nameValue}
            onChange={(e) => onNameChange(e.target.value)}
            maxLength={24}
            placeholder="Tu nombre…"
            className="text-display text-sm md:text-base bg-transparent outline-none flex-1 min-w-0"
          />
          <span aria-hidden className="text-foreground/40 text-xs">✏️</span>
        </label>
      ) : (
        <div className="flex items-center gap-2 mb-2">
          <div className="w-3 h-3 rounded-full" style={{ background: color }} />
          <div className="text-display text-sm md:text-base flex-1 truncate">{nameLabel ?? title}</div>
        </div>
      )}
      {/* 3D circular carousel */}
      <div
        className="flex items-center justify-center gap-1 md:gap-2 select-none"
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <button
          aria-label="Anterior"
          onClick={() => change(-1)}
          className="text-display w-8 h-8 md:w-9 md:h-9 rounded-full bg-white/70 hover:bg-white shadow text-lg leading-none shrink-0"
        >
          ‹
        </button>
        <div
          className="relative flex-1 h-24 md:h-28 touch-pan-y"
          style={{ perspective: "700px" }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
        >
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Radiation behind the centered fruit */}
            {!bursting && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <RadiationLines color={color} size={130} count={14} speed={7} />
              </div>
            )}
            {ring.map(({ fruit, off }) => {
              const taken = other !== undefined && fruit === other;
              const theta = off * angleStep; // degrees
              const rad = (theta * Math.PI) / 180;
              const x = Math.sin(rad) * radius;
              const z = Math.cos(rad) * radius - radius; // 0 at center, negative further away
              // Scale by depth: closer (z=0) bigger, further (z=-radius) smaller.
              const depth = (z + radius) / radius; // 1 at center, ~0 at far sides
              const scale = 0.45 + depth * 0.55;
              const opacity = 0.35 + depth * 0.65;
              const isCenter = off === 0;
              return (
                <button
                  key={`${fruit}-${off}`}
                  disabled={isCenter || taken}
                  onClick={() => {
                    if (isCenter || taken) return;
                    onChange(fruit);
                  }}
                  className="absolute transition-all duration-300 ease-out rounded-2xl p-1.5"
                  style={{
                    transform: `translate3d(${x}px, 0, ${z}px) rotateY(${-theta}deg) scale(${scale})`,
                    opacity: taken ? 0.2 : opacity,
                    background: isCenter ? "oklch(1 0 0 / 0.18)" : "oklch(1 0 0 / 0.55)",
                    backdropFilter: isCenter ? "blur(6px)" : undefined,
                    WebkitBackdropFilter: isCenter ? "blur(6px)" : undefined,
                    border: isCenter ? "1px solid oklch(1 0 0 / 0.45)" : undefined,
                    boxShadow: isCenter ? "0 8px 22px rgba(0,0,0,0.18), inset 0 0 18px oklch(1 0 0 / 0.25)" : "0 2px 6px rgba(0,0,0,0.08)",
                    zIndex: 100 + Math.round(depth * 100),
                    cursor: taken ? "not-allowed" : isCenter ? "default" : "pointer",
                  }}
                  title={fruitLabel(fruit)}
                >
                  <div className="relative">
                    <div className={isCenter && bursting ? "animate-squish-out" : ""}>
                      <FruitSlice fruit={fruit} size={isCenter ? 72 : 48} faded={taken} />
                    </div>
                    {isCenter && bursting && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <LiquidSplash color={fruitColor(value)} size={90} />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <button
          aria-label="Siguiente"
          onClick={() => change(1)}
          className="text-display w-8 h-8 md:w-9 md:h-9 rounded-full bg-white/70 hover:bg-white shadow text-lg leading-none shrink-0"
        >
          ›
        </button>
      </div>
      <div className="text-display text-center text-sm md:text-base mt-1">{fruitLabel(value)}</div>
    </div>
  );
}
