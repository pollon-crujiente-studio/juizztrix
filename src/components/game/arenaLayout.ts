/**
 * How the match screen is arranged for a given viewport. The board itself is
 * sized by CSS (it takes whatever space the HUD leaves), so this only decides
 * where the cups, badges and recipes go.
 *
 * - portrait: cups + badges above the board, recipes below.
 * - side:     badges and both cups left of the board, recipes right (short screens).
 * - top:      badges above, cups stacked left, recipes right (squarish screens).
 * - wide:     roomy desktop — badges above, a cup each side, recipes far right.
 */
export type ArenaLayout = "portrait" | "side" | "top" | "wide";

export function pickArenaLayout(vw: number, vh: number): { layout: ArenaLayout; compact: boolean } {
  if (vw <= vh) return { layout: "portrait", compact: !(vw >= 700 && vh >= 1000) };
  if (vw >= 1100 && vh >= 720) return { layout: "wide", compact: false };
  // Rough board size each arrangement would leave; the stacked cups of "top"
  // need about 380px of height.
  const side = Math.min(vh - 20, vw - 300);
  const top = vh >= 380 ? Math.min(vh - 80, vw - 215) : 0;
  return { layout: top > side ? "top" : "side", compact: true };
}
