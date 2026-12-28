import { useLayoutEffect, useRef, useState } from "react";
import { Settings, X, RotateCcw, LogOut, Volume2, VolumeX, Smartphone, Monitor, Wand2, Sparkles, TreePine, Square, Waves, Slice, Circle, Music, Shuffle } from "lucide-react";
import type { MobileOverride } from "@/hooks/use-mobile-mode";
import type { BoardSkin, PreviewStyle } from "@/components/Board";
import { MUSIC_PAIRS, type MusicPairId, type MusicPairChoice } from "./matchMusic";
import FullscreenButton from "@/components/FullscreenButton";
export default function SettingsMenu({
  placement,
  open,
  onToggle,
  muted,
  volume,
  gamepadName,
  screenMode,
  onScreenModeChange,
  boardSkin,
  onBoardSkinChange,
  previewStyle,
  onPreviewStyleChange,
  musicPair,
  activePair,
  onMusicPairChange,
  onMuteToggle,
  onVolumeChange,
  onReset,
  onExit,
}: {
  /** Whether the panel opens below the button or above it. */
  placement: "up" | "down";
  open: boolean;
  onToggle: () => void;
  muted: boolean;
  volume: number;
  gamepadName: string | null;
  screenMode: MobileOverride;
  onScreenModeChange: (v: MobileOverride) => void;
  boardSkin: BoardSkin;
  onBoardSkinChange: (v: BoardSkin) => void;
  previewStyle: PreviewStyle;
  onPreviewStyleChange: (v: PreviewStyle) => void;
  musicPair: MusicPairChoice;
  activePair: MusicPairId;
  onMusicPairChange: (v: MusicPairChoice) => void;
  onMuteToggle: () => void;
  onVolumeChange: (v: number) => void;
  onReset?: () => void;
  onExit: () => void;
}) {
  const [tab, setTab] = useState<"opciones" | "controles">("opciones");
  // The panel never scrolls: when it is taller or wider than the room it has,
  // it is shrunk towards the button it opens from.
  const panelFitRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = panelFitRef.current;
    if (!open || !el) return;
    const fit = () => {
      el.style.transform = "none";
      const r = el.getBoundingClientRect();
      const roomY = placement === "up" ? r.bottom - 8 : window.innerHeight - r.top - 8;
      const roomX = r.right - 8;
      const k = Math.min(1, roomY / r.height, roomX / r.width);
      el.style.transform = `scale(${Math.floor(k * 1000) / 1000})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [open, tab, placement]);
  return (
    <div className="relative shrink-0">
      <button
        onClick={onToggle}
        aria-label="Opciones"
        className="comic-menu-toggle relative w-12 h-12 rounded-full shadow-lg hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
        style={{
          background: "var(--gradient-juice)",
          border: "2px solid oklch(1 0 0 / 0.6)",
          boxShadow: "0 6px 16px -6px oklch(0 0 0 / 0.35), inset 0 -2px 0 oklch(0 0 0 / 0.1), inset 0 2px 0 oklch(1 0 0 / 0.5)",
        }}
      >
        <Settings
          size={22}
          color="var(--comic-ink)"
          strokeWidth={2.5}
          className={open ? "rotate-90 transition-transform" : "transition-transform"}
        />
      </button>
      {open && (
        <div
          ref={panelFitRef}
          className="absolute right-0 z-50"
          style={
            placement === "up"
              ? { bottom: "100%", paddingBottom: 8, transformOrigin: "bottom right" }
              : { top: "100%", paddingTop: 8, transformOrigin: "top right" }
          }
        >
        <div
          className="comic-menu-panel w-72 rounded-2xl p-4 shadow-2xl animate-pop-in"
          style={{
            background: "oklch(1 0 0 / 0.92)",
            backdropFilter: "blur(10px)",
            border: "2px solid oklch(1 0 0 / 0.7)",
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="text-display text-base">Menú</div>
            <button
              onClick={onToggle}
              className="w-7 h-7 rounded-full bg-white/70 hover:bg-white flex items-center justify-center"
              aria-label="Cerrar"
            >
              <X size={16} />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-3 p-1 rounded-xl bg-white/60">
            <button
              onClick={() => setTab("opciones")}
              className={`flex-1 text-display text-xs px-2 py-1.5 rounded-lg transition-all ${
                tab === "opciones" ? "bg-primary text-primary-foreground shadow" : "text-foreground/70 hover:bg-white"
              }`}
            >
              Opciones
            </button>
            <button
              onClick={() => setTab("controles")}
              className={`flex-1 text-display text-xs px-2 py-1.5 rounded-lg transition-all ${
                tab === "controles" ? "bg-primary text-primary-foreground shadow" : "text-foreground/70 hover:bg-white"
              }`}
            >
              Controles
            </button>
          </div>

          {tab === "opciones" && (
            <>
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-display text-sm text-foreground/70">Volumen</span>
                  <button
                    onClick={onMuteToggle}
                    className="w-8 h-8 rounded-full bg-white/70 hover:bg-white flex items-center justify-center"
                    aria-label={muted ? "Activar sonido" : "Silenciar"}
                  >
                    {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  className="w-full accent-primary"
                  disabled={muted}
                />
              </div>

              <div className="mb-4">
                <FullscreenButton variant="row" />
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2 flex items-center gap-1.5">
                  <Music size={14} /> Música
                  {musicPair === "auto" && (
                    <span className="text-[10px] text-foreground/50 ml-auto">
                      Sonando: {MUSIC_PAIRS.find((p) => p.id === activePair)?.label}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "auto" as const, label: "Auto", Icon: Shuffle },
                      { v: "pair1" as const, label: "1", Icon: Music },
                      { v: "pair2" as const, label: "2", Icon: Music },
                      { v: "pair3" as const, label: "3", Icon: Music },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onMusicPairChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        musicPair === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2">Pantalla</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "auto" as const, label: "Auto", Icon: Wand2 },
                      { v: "mobile" as const, label: "Móvil", Icon: Smartphone },
                      { v: "desktop" as const, label: "PC", Icon: Monitor },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onScreenModeChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        screenMode === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2">Tablero</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "glass" as const, label: "Cristal", Icon: Sparkles },
                      { v: "wood" as const, label: "Madera", Icon: TreePine },
                      { v: "slate" as const, label: "Pizarra", Icon: Square },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onBoardSkinChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        boardSkin === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2">Sombra</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "wave" as const, label: "Wave", Icon: Waves },
                      { v: "slice" as const, label: "Slice", Icon: Slice },
                      { v: "bubble" as const, label: "Bubble", Icon: Circle },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onPreviewStyleChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        previewStyle === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {onReset && <button
                  onClick={onReset}
                  className="text-display text-sm px-3 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground flex items-center gap-2 justify-center"
                >
                  <RotateCcw size={16} /> Reiniciar partida
                </button>}
                <button
                  onClick={onExit}
                  className="text-display text-sm px-3 py-2 rounded-xl bg-white/70 hover:bg-white border border-border flex items-center gap-2 justify-center"
                >
                  <LogOut size={16} /> Salir de la partida
                </button>
              </div>
            </>
          )}

          {tab === "controles" && (
            <div className="text-display text-xs text-foreground/80 space-y-2">
              <div className="flex items-start gap-2">
                <span>⌨️</span>
                <div>
                  <b>Flechas</b>: mover · <b>Z</b>: rotar · <b>X</b>/Enter: colocar
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span>🖱️</span>
                <div>
                  <b>Click izq.</b>: colocar · <b>Click der.</b>: rotar
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span>🎮</span>
                <div>
                  {gamepadName ? (
                    <>
                      <b>{gamepadName.split("(")[0].trim()}</b>: A/Y colocar · B/X rotar
                    </>
                  ) : (
                    <>Conecta un mando para jugar con gamepad</>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      )}
    </div>
  );
}
