import { useEffect, useRef, type ReactNode } from "react";

/**
 * Safety net for the "no scroll, ever" rule: the content keeps its natural
 * layout and, only when it is taller or wider than the space it is given, is
 * shrunk with a transform so that nothing is cut and nothing scrolls.
 * The scale is written straight to the element (no React re-render).
 */
export default function FitToScreen({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const fit = () => {
      const w = inner.offsetWidth;
      const h = inner.offsetHeight;
      const k =
        w > 0 && h > 0
          ? Math.min(1, outer.clientWidth / w, outer.clientHeight / h)
          : 1;
      inner.style.transform = `translate3d(-50%, -50%, 0) scale(${Math.floor(k * 1000) / 1000})`;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(outer);
    ro.observe(inner);
    fit();
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outerRef} className={`fit-outer ${className}`}>
      <div ref={innerRef} className="fit-inner">
        {children}
      </div>
    </div>
  );
}
