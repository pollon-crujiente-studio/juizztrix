import { Maximize, Minimize } from "lucide-react";
import { toggleFullscreen, useFullscreen } from "@/lib/fullscreen";

/**
 * Enters or leaves full screen. Renders nothing where the browser has no
 * full screen (iPhone Safari), so no dead button is ever shown.
 * - "corner": round 44px button for the corner of a menu.
 * - "row": full-width row for an options panel.
 */
export default function FullscreenButton({ variant }: { variant: "corner" | "row" }) {
  const { supported, active } = useFullscreen();
  if (!supported) return null;
  const label = active ? "Salir de pantalla completa" : "Pantalla completa";
  const Icon = active ? Minimize : Maximize;
  if (variant === "row") {
    return (
      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        aria-pressed={active}
        className="fullscreen-row text-display text-sm w-full min-h-11 px-3 py-2 rounded-xl bg-white/70 hover:bg-white text-foreground inline-flex items-center gap-2"
      >
        <Icon size={16} /> {label}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => void toggleFullscreen()}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className="fullscreen-corner"
    >
      <Icon size={20} />
    </button>
  );
}
