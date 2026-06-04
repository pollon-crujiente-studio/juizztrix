import { useEffect, useState } from "react";
import {
  getSceneImage,
  type SceneDay,
  type ScenePhase,
  type SceneVariant,
} from "@/lib/scenarios";

interface Props {
  day: SceneDay;
  variant: SceneVariant;
  phase: ScenePhase;
}

/** Fondo de escenario a pantalla completa. Cubre todo el viewport, hace
 *  cross-fade entre fases (sunshine -> sunset -> night) y usa la variante
 *  vertical u horizontal según orientación del dispositivo. Si la imagen
 *  pedida no existe, el fondo queda en negro. */
export function SceneBackground({ day, variant, phase }: Props) {
  const [orientation, setOrientation] = useState<"vertical" | "horizontal">(() => {
    if (typeof window === "undefined") return "horizontal";
    return window.innerHeight > window.innerWidth ? "vertical" : "horizontal";
  });

  useEffect(() => {
    const update = () => {
      setOrientation(window.innerHeight > window.innerWidth ? "vertical" : "horizontal");
    };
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
    const prev = root.dataset.scene;
    root.dataset.scene = "1";
    return () => {
      if (prev === undefined) delete root.dataset.scene;
      else root.dataset.scene = prev;
    };
  }, []);

  const phases: ScenePhase[] = ["sunshine", "sunset", "night"];

  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 pointer-events-none"
      style={{ background: "#000" }}
    >
      {phases.map((p) => {
        const url = getSceneImage(day, variant, orientation, p);
        if (!url) return null;
        return (
          <img
            key={p}
            src={url}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-[1400ms]"
            style={{ opacity: p === phase ? 1 : 0 }}
            draggable={false}
          />
        );
      })}
    </div>
  );
}