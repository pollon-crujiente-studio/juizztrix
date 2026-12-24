import { Sunset } from "lucide-react";

/** How long the overlay stays mounted; the CSS animations share this length. */
export const PHASE_TRANSITION_MS = 3200;

/** Sunshine → Golden Hour: the light turns amber and a glass card names the new phase. */
export default function PhaseTransition({ title, hint }: { title: string; hint: string }) {
  return <div className="phase-shift" data-light="sunset" role="status">
    <div className="phase-shift-veil"/>
    <div className="phase-shift-sun"/>
    <div className="phase-shift-horizon"/>
    <div className="phase-shift-card glass-board text-display">
      <span className="phase-shift-icon" aria-hidden><Sunset/></span>
      <small>FASE 2</small>
      <strong>{title}</strong>
      <i aria-hidden/>
      <p>{hint}</p>
    </div>
  </div>;
}
