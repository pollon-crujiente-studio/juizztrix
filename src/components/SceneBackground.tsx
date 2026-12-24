import { useCallback, useEffect, useRef, useState } from "react";
import {
  SCENE_PHASES,
  currentSceneOrientation,
  getSceneGradient,
  getSceneImage,
  isSceneImageReady,
  markSceneImageReady,
  type SceneDay,
  type ScenePhase,
  type SceneVariant,
} from "@/lib/scenarios";

interface Props {
  day: SceneDay;
  variant: SceneVariant;
  phase: ScenePhase;
}

/** Tiempo máximo que las fases siguientes esperan a la imagen actual antes
 *  de empezar a descargarse igualmente. */
const DEFER_FALLBACK_MS = 4000;

/** Fondo de escenario a pantalla completa. Cubre todo el viewport, hace
 *  cross-fade entre fases (sunshine -> sunset -> night) y usa la variante
 *  vertical u horizontal según orientación del dispositivo.
 *
 *  Carga: la imagen de la fase actual se pide sola y con prioridad alta; las
 *  otras fases se piden después, con prioridad baja. Mientras una imagen no
 *  ha llegado se ve un degradado con los colores de esa fase (negro solo si
 *  el día no tiene colores definidos). */
export function SceneBackground({ day, variant, phase }: Props) {
  const [orientation, setOrientation] = useState<"vertical" | "horizontal">("horizontal");

  useEffect(() => {
    const update = () => setOrientation(currentSceneOrientation());
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  // Mark the document so global body-gradient overlays are suppressed while a
  // scene background is mounted (otherwise the night/finale gradients defined
  // in styles.css cover the sunset/night scene images).
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.dataset["scene"];
    root.dataset["scene"] = "1";
    return () => {
      if (prev === undefined) delete root.dataset["scene"];
      else root.dataset["scene"] = prev;
    };
  }, []);

  // Bumped whenever an image finishes loading, to repaint with it visible.
  const [, setLoadTick] = useState(0);
  const onReady = useCallback((url: string) => {
    if (isSceneImageReady(url)) return;
    markSceneImageReady(url);
    setLoadTick((n) => n + 1);
  }, []);

  const currentUrl = getSceneImage(day, variant, orientation, phase);
  const currentReady = currentUrl === null || isSceneImageReady(currentUrl);

  // The other phases start downloading only once the visible one has arrived
  // (or after a safety delay), so they never compete with it for bandwidth.
  const [loadRest, setLoadRest] = useState(currentReady);
  useEffect(() => {
    if (loadRest) return;
    if (currentReady) {
      setLoadRest(true);
      return;
    }
    const t = window.setTimeout(() => setLoadRest(true), DEFER_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, [loadRest, currentReady]);

  // The first image fades in quickly; phase changes keep the slow cross-fade.
  const firstPhase = useRef(phase);
  const firstReveal = phase === firstPhase.current;

  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden"
      style={{ background: "#000" }}
    >
      {SCENE_PHASES.map((p) => {
        const gradient = getSceneGradient(day, p);
        if (!gradient) return null;
        return (
          <div
            key={`g-${p}`}
            className="absolute inset-0 transition-opacity duration-[1400ms]"
            style={{ background: gradient, opacity: p === phase ? 1 : 0 }}
          />
        );
      })}
      {SCENE_PHASES.map((p) => {
        const url = getSceneImage(day, variant, orientation, p);
        if (!url) return null;
        const isCurrent = p === phase;
        if (!isCurrent && !loadRest && !isSceneImageReady(url)) return null;
        const visible = isCurrent && isSceneImageReady(url);
        return (
          <img
            key={url}
            ref={(el) => {
              // Covers an image that was already in the browser cache.
              if (el && el.complete && el.naturalWidth > 0) onReady(url);
            }}
            src={url}
            alt=""
            decoding="async"
            fetchPriority={isCurrent ? "high" : "low"}
            onLoad={() => onReady(url)}
            className="absolute inset-0 w-full h-full object-cover transition-opacity"
            style={{
              opacity: visible ? 1 : 0,
              transitionDuration: firstReveal ? "450ms" : "1400ms",
            }}
            draggable={false}
          />
        );
      })}
    </div>
  );
}
