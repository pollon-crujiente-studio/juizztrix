import { Moon, Sun, Sunset } from "lucide-react";

export type MatchLight = "sunshine" | "sunset" | "night";
const STEPS: MatchLight[] = ["sunshine", "sunset", "night"];

/** Centre piece of the match header: which part of the day the match is in. */
export default function PhasePlaque({ phase, label, caption }: { phase: MatchLight; label: string; caption?: string | undefined }) {
  const step = STEPS.indexOf(phase) + 1;
  const Icon = phase === "sunshine" ? Sun : phase === "sunset" ? Sunset : Moon;
  const small = caption ?? `FASE ${step}`;
  return <div className="lounge-phase glass-board text-display" data-phase-light={phase} role="status" aria-label={`${small}: ${label}`}>
    <span className="lounge-phase-icon" aria-hidden><Icon/></span>
    <span className="lounge-phase-text"><small>{small}</small><strong key={label}>{label}</strong></span>
    <span className="lounge-phase-steps" aria-hidden>
      {STEPS.map((s, i) => <i key={s} data-on={i < step} data-now={i === step - 1}/>)}
    </span>
  </div>;
}
