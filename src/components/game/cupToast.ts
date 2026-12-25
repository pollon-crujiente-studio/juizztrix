/** Length of the whole toast; the result card should wait this long. */
export const CUP_TOAST_MS = 5200;

const START_MS = 600;
const MOVE_MS = 4000;
const CLINK_AT = 0.6;
/** Foot and rim of the glass, as fractions of the picture height. */
const ORIGIN_Y = 0.96;
const RIM_Y = 0.23;

/**
 * Victory toast. Only the two glasses leave their panels: they glide to the
 * middle of the screen, pause, lean in and clink. `panels` are the left and
 * right player panels as seen on screen. Returns a function that undoes it.
 */
export function runCupToast(panels: [HTMLElement | null, HTMLElement | null], onClink: () => void): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const animations: Animation[] = [];
  let spark: HTMLElement | null = null;
  let dim: HTMLElement | null = null;
  const left = panels[0]?.querySelector<SVGSVGElement>(".smoothie-glass") ?? null;
  const right = panels[1]?.querySelector<SVGSVGElement>(".smoothie-glass") ?? null;
  const cups = [left, right];
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const undo = () => {
    timers.forEach(clearTimeout);
    animations.forEach((a) => a.cancel());
    spark?.remove();
    dim?.remove();
    panels.forEach((p) => p?.classList.remove("cup-toasting"));
    cups.forEach((c) => {
      if (!c) return;
      c.style.transformOrigin = "";
      c.style.willChange = "";
    });
  };

  if (still || !left || !right || typeof left.animate !== "function") {
    timers.push(setTimeout(onClink, START_MS));
    return undo;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let rimY = vh / 2;
  panels.forEach((p) => p?.classList.add("cup-toasting"));
  // A soft shade behind the glasses so they read clearly over the board.
  dim = document.createElement("div");
  dim.className = "toast-dim";
  document.body.appendChild(dim);
  cups.forEach((cup, i) => {
    if (!cup) return;
    const r = cup.getBoundingClientRect();
    const scale = Math.min(3.4, Math.max(1.1, Math.min(vh * 0.36, vw * 0.58) / r.height));
    const w = r.width * scale;
    const h = r.height * scale;
    const away = i === 0 ? -1 : 1; // left glass sits left of the centre
    // Scaling happens around the foot of the glass, so aim the foot.
    const footX = vw / 2 + away * w * 0.52;
    const footY = vh / 2 + h * (ORIGIN_Y - 0.5);
    const tx = footX - (r.left + r.width / 2);
    const ty = footY - (r.top + r.height * ORIGIN_Y);
    rimY = vh / 2 - h * (0.5 - RIM_Y) + h * 0.03;
    const at = (lift: number, tilt: number) =>
      `translate3d(${tx}px, ${ty + lift}px, 0) scale(${scale}) rotate(${tilt}deg)`;
    cup.style.transformOrigin = `50% ${ORIGIN_Y * 100}%`;
    cup.style.willChange = "transform";
    animations.push(cup.animate([
      { offset: 0, transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)", easing: "cubic-bezier(.45,0,.2,1)" },
      { offset: 0.4, transform: at(0, 0), easing: "ease-in-out" },
      { offset: 0.5, transform: at(-6, away * 5), easing: "cubic-bezier(.5,0,.9,.6)" },
      { offset: CLINK_AT, transform: at(0, -away * 7), easing: "ease-out" },
      { offset: 0.68, transform: at(-4, -away * 2), easing: "ease-in-out" },
      { offset: 0.76, transform: at(0, -away * 4), easing: "ease-in-out" },
      { offset: 0.88, transform: at(-3, -away * 1), easing: "ease-in-out" },
      { offset: 1, transform: at(0, 0) },
    ], { duration: MOVE_MS, delay: START_MS, fill: "both" }));
  });

  timers.push(setTimeout(() => {
    onClink();
    spark = document.createElement("div");
    spark.className = "toast-spark";
    spark.style.left = `${vw / 2}px`;
    spark.style.top = `${rimY}px`;
    document.body.appendChild(spark);
  }, START_MS + MOVE_MS * CLINK_AT));
  return undo;
}
