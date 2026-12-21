import { useRef } from "react";
import type { FruitId } from "@/game/types";
import FruitSlice, { fruitColor, fruitLabel } from "@/components/FruitSlice";
import LiquidSplash from "@/components/LiquidSplash";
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

  return (
    <div className="comic-fruit-picker">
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
      <div className="comic-fruit-stage">
        {/* Showcase: the chosen fruit, big, with its name as a headline. */}
        <div
          className="comic-fruit-hero"
          style={{ "--tile-fruit": fruitColor(value) } as React.CSSProperties}
          aria-live="polite"
        >
          <div key={value} className="comic-fruit-hero-art">
            <FruitSlice fruit={value} size={96} />
          </div>
          <div key={`${value}-name`} className="comic-fruit-hero-name text-display">{fruitLabel(value)}</div>
        </div>
        <div className="comic-fruit-grid select-none" role="group" aria-label={`Frutas de ${nameLabel ?? title ?? "jugador"}`}
          tabIndex={0} onKeyDown={onKeyDown} onTouchStart={onTouchStart} onTouchMove={onTouchMove}>
          {fruits.map((fruit) => {
            const taken = other !== undefined && fruit === other;
            const selected = fruit === value;
            return (
              <button key={fruit} type="button" aria-label={fruitLabel(fruit)} aria-pressed={selected}
                disabled={taken} onClick={() => onChange(fruit)}
                className="comic-fruit-tile" style={{ "--tile-fruit": fruitColor(fruit) } as React.CSSProperties}>
                <div className={selected && bursting ? "animate-squish-out" : ""}>
                  <FruitSlice fruit={fruit} size={32} faded={taken} />
                </div>
                {selected && <span className="comic-fruit-check" aria-hidden>✓</span>}
                {selected && bursting && <div className="absolute inset-0 pointer-events-none"><LiquidSplash color={fruitColor(value)} size={44} /></div>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
