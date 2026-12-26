import { useId } from "react";

export type MatchLight = "sunshine" | "sunset" | "night";

/** Soft sky marks drawn with light, not badges: a sun, a sun on the water, a moon. */
function SkyMark({ phase, id }: { phase: MatchLight; id: string }) {
  if (phase === "night") return <svg viewBox="0 0 48 48">
    <circle cx="23" cy="24" r="17" fill={`url(#${id}-sky-glow)`}/>
    <path d="M30 9.5a15 15 0 1 0 8.5 25.6A12.6 12.6 0 0 1 30 9.5Z" fill={`url(#${id}-sky-moon)`}/>
    <path d="M39 9l1.1 3.1 3.1 1.1-3.1 1.1L39 17.4l-1.1-3.1-3.1-1.1 3.1-1.1Z" fill="white"/>
    <path d="M10 6l.8 2.2 2.2.8-2.2.8L10 12l-.8-2.2L7 9l2.2-.8Z" fill="white" opacity=".85"/>
    <circle cx="43" cy="26" r="1" fill="white" opacity=".8"/>
  </svg>;
  if (phase === "sunset") return <svg viewBox="0 0 48 48">
    <circle cx="24" cy="29" r="21" fill={`url(#${id}-sky-glow)`}/>
    <path d="M9 30a15 15 0 0 1 30 0Z" fill={`url(#${id}-sky-sun)`}/>
    <path d="M14.5 22.5a11 11 0 0 1 8-6.6" fill="none" stroke="white" strokeOpacity=".75" strokeWidth="1.6" strokeLinecap="round"/>
    <g fill="none" stroke={`url(#${id}-sky-sun)`} strokeLinecap="round">
      <path d="M5 33.5h38" strokeWidth="1.8"/><path d="M11 37.6h26" strokeWidth="1.6" opacity=".75"/><path d="M17 41.6h14" strokeWidth="1.4" opacity=".5"/>
    </g>
  </svg>;
  return <svg viewBox="0 0 48 48">
    <circle cx="24" cy="24" r="23" fill={`url(#${id}-sky-glow)`}/>
    <g stroke={`url(#${id}-sky-sun)`} strokeWidth="2.2" strokeLinecap="round" opacity=".85">
      {Array.from({ length: 8 }, (_, i) => <path key={i} d="M24 4.5v5" transform={`rotate(${i * 45} 24 24)`}/>)}
    </g>
    <circle cx="24" cy="24" r="11.5" fill={`url(#${id}-sky-sun)`}/>
    <path d="M15.6 22a8.8 8.8 0 0 1 7-6.6" fill="none" stroke="white" strokeOpacity=".85" strokeWidth="1.8" strokeLinecap="round"/>
    <circle cx="37.5" cy="36.5" r="2.6" fill="white" opacity=".55"/><circle cx="36.8" cy="35.8" r=".8" fill="white"/>
  </svg>;
}

/** Centre of the match header: just the name of the part of the day, written in light. */
export default function PhasePlaque({ phase, label, caption }: { phase: MatchLight; label: string; caption?: string | undefined }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return <div className="phase-title text-display" data-phase-light={phase} role="status" aria-label={caption ? `${label}, ${caption}` : label}>
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <radialGradient id={`${id}-sky-glow`}><stop offset="0" stopColor="var(--sky-b)" stopOpacity=".7"/><stop offset=".55" stopColor="var(--sky-b)" stopOpacity=".22"/><stop offset="1" stopColor="var(--sky-b)" stopOpacity="0"/></radialGradient>
        <linearGradient id={`${id}-sky-sun`} x2="0" y2="1"><stop offset="0" stopColor="var(--sky-a)"/><stop offset="1" stopColor="var(--sky-c)"/></linearGradient>
        <linearGradient id={`${id}-sky-moon`} x2="1" y2="1"><stop offset="0" stopColor="white"/><stop offset="1" stopColor="var(--sky-c)"/></linearGradient>
      </defs>
    </svg>
    <span className="phase-title-mark" aria-hidden key={phase}><SkyMark phase={phase} id={id}/></span>
    <span className="phase-title-name" key={label}>
      <span className="phase-title-back" aria-hidden>{label}</span>
      <strong>{label}</strong>
    </span>
    {caption && <small>{caption}</small>}
    <span className="phase-title-water" aria-hidden/>
  </div>;
}
