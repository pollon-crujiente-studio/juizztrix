import { useEffect, useState } from "react";

export type MobileOverride = "auto" | "mobile" | "desktop";
export type Orientation = "portrait" | "landscape";

const STORAGE_KEY = "fruitrix:mobile-override";

function readOverride(): MobileOverride {
  if (typeof window === "undefined") return "auto";
  const v = window.localStorage.getItem(STORAGE_KEY);
  if (v === "mobile" || v === "desktop" || v === "auto") return v;
  return "auto";
}

function detectMobile(): boolean {
  if (typeof window === "undefined") return false;
  const narrow = window.innerWidth < 900;
  const touch =
    "ontouchstart" in window ||
    (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);
  return narrow && touch;
}

function detectOrientation(): Orientation {
  if (typeof window === "undefined") return "portrait";
  return window.innerWidth >= window.innerHeight ? "landscape" : "portrait";
}

export function useMobileMode() {
  const [override, setOverrideState] = useState<MobileOverride>(() => readOverride());
  const [autoMobile, setAutoMobile] = useState<boolean>(() => detectMobile());
  const [orientation, setOrientation] = useState<Orientation>(() => detectOrientation());
  const [vw, setVw] = useState<number>(() => (typeof window !== "undefined" ? window.innerWidth : 1024));
  const [vh, setVh] = useState<number>(() => (typeof window !== "undefined" ? window.innerHeight : 768));

  useEffect(() => {
    const onResize = () => {
      setAutoMobile(detectMobile());
      setOrientation(detectOrientation());
      setVw(window.innerWidth);
      setVh(window.innerHeight);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  const setOverride = (v: MobileOverride) => {
    setOverrideState(v);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, v);
    }
  };

  const mobile = override === "mobile" ? true : override === "desktop" ? false : autoMobile;

  return { mobile, orientation, override, setOverride, vw, vh };
}
