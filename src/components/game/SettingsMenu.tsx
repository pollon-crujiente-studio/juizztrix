import { useState } from "react";
import { createPortal } from "react-dom";
import { Settings, X } from "lucide-react";
import type { MobileOverride } from "@/hooks/use-mobile-mode";
import type { BoardSkin, PreviewStyle } from "@/components/Board";
import { MUSIC_PAIRS, type MusicPairId, type MusicPairChoice } from "./matchMusic";
import FullscreenButton from "@/components/FullscreenButton";
import FitToScreen from "@/components/FitToScreen";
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
  const choices = <T extends string>(label: string, value: T, options: [T, string][], change: (v: T) => void) => (
    <div className="match-settings-group">
      <div className="match-settings-label">{label}</div>
      <div className="match-settings-choices" role="group" aria-label={label}>
        {options.map(([id, name]) => <button key={id} aria-pressed={value === id}
          onClick={() => change(id)} className="lounge-button">{name}</button>)}
      </div>
    </div>
  );
  return <>
    <button onClick={onToggle} aria-label="Opciones" className="lounge-button lounge-options"><Settings size={22}/></button>
    {open && createPortal(
      <div className="match-settings-backdrop" onClick={onToggle}>
        <FitToScreen className="max-w-2xl">
          <div className="match-settings-panel glass-board" role="dialog" aria-modal="true" aria-label="Opciones de partida" onClick={e=>e.stopPropagation()}>
            <header className="match-settings-heading"><strong>Menú de partida</strong><button className="lounge-button" onClick={onToggle} aria-label="Cerrar"><X size={18}/></button></header>
            <div className="match-settings-tabs">
              <button className="lounge-button" aria-pressed={tab === "opciones"} onClick={()=>setTab("opciones")}>Opciones</button>
              <button className="lounge-button" aria-pressed={tab === "controles"} onClick={()=>setTab("controles")}>Controles</button>
            </div>
            {tab === "opciones" ? <div className="match-settings-grid">
              <div className="match-settings-group"><div className="match-settings-volume"><label htmlFor="match-volume">Volumen</label><button className="lounge-button" onClick={onMuteToggle} aria-label={muted ? "Activar sonido" : "Silenciar"}>{muted ? "Activar" : "Silenciar"}</button></div>
                <input id="match-volume" type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume} disabled={muted} onChange={e=>onVolumeChange(Number(e.target.value))}/>
              </div>
              <div className="match-settings-group"><div className="match-settings-label">Pantalla completa</div><FullscreenButton variant="row"/></div>
              {choices("Música",musicPair,[["auto","Auto"],["pair1","1"],["pair2","2"],["pair3","3"]],onMusicPairChange)}
              {choices("Pantalla",screenMode,[["auto","Auto"],["mobile","Móvil"],["desktop","PC"]],onScreenModeChange)}
              {choices("Tablero",boardSkin,[["glass","Cristal"],["wood","Madera"],["slate","Pizarra"]],onBoardSkinChange)}
              {choices("Sombra",previewStyle,[["wave","Wave"],["slice","Slice"],["bubble","Bubble"]],onPreviewStyleChange)}
              <footer className="match-settings-actions">
                <small>Sonando: {MUSIC_PAIRS.find(p=>p.id===activePair)?.label}</small>
                {onReset && <button className="lounge-button" onClick={onReset}>Reiniciar partida</button>}
                <button className="lounge-button" onClick={onExit}>Salir de la partida</button>
              </footer>
            </div> : <div className="match-settings-controls">
              <p><b>Flechas</b>: mover · <b>Z</b>: rotar · <b>X / Enter</b>: colocar.</p>
              <p><b>Ratón</b>: clic izquierdo para colocar; clic derecho para rotar.</p>
              <p><b>Táctil</b>: arrastra para mover la sombra; toca de nuevo la sombra para colocar. Dos dedos para rotar.</p>
              <p><b>Mando</b>: {gamepadName ? gamepadName.split("(")[0] : "Conecta un mando en modo local/CPU"}.</p>
            </div>}
          </div>
        </FitToScreen>
      </div>, document.body,
    )}
  </>;
}
