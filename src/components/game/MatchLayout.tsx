import type { ReactNode } from "react";
import type { ArenaLayout } from "./arenaLayout";

/** Shared visual frame; gameplay and connection state stay with their owners. */
export default function MatchLayout({ layout, compact, phase, header, left, right, board, footer, children }:{
  layout:ArenaLayout; compact:boolean; phase:"sunshine"|"sunset"|"night";
  header:ReactNode; left:ReactNode; right:ReactNode; board:ReactNode; footer:ReactNode; children?:ReactNode;
}) {
  return <div className="lounge-match-layout" data-layout={layout} data-compact={compact} data-light={phase}>
    <div className="lounge-match-header">{header}</div>
    <div className="lounge-left-player">{left}</div>
    <div className="lounge-board-slot arena-board">{board}</div>
    <div className="lounge-right-player">{right}</div>
    <div className="lounge-match-footer">{footer}</div>
    {children}
  </div>;
}
