/** While this lasts the match waits: the sun falls, then the card names the phase. */
export const PHASE_TRANSITION_MS = 4200;
/** How long the reminder stays at the bottom once the card has gone. */
export const PHASE_HINT_MS = 4600;
/** How long the whole overlay stays mounted. */
export const PHASE_OVERLAY_MS = PHASE_TRANSITION_MS + PHASE_HINT_MS;

/**
 * Sunshine → Golden Hour. The sun falls while the scene behind it changes (the
 * owner switches the background in the same instant it mounts this), then a
 * glass card shows the name alone, and last a short reminder waits at the bottom.
 */
export default function PhaseTransition({ title, hint }: { title: string; hint: string }) {
  return <div className="phase-shift" data-light="sunset">
    <div className="phase-shift-veil"/>
    <div className="phase-shift-sun"/>
    <div className="phase-shift-horizon"/>
    <div className="phase-shift-card glass-board text-display" role="status"><strong>{title}</strong><i aria-hidden/></div>
    <p className="phase-shift-hint glass-board" role="status">{hint}</p>
  </div>;
}
