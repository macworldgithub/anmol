/* Outline nav icons drawn as our own SVGs (Font Awesome Free has no outline variants of these). 16px, currentColor. */
const P = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }

/** Single speech bubble with two text lines. */
export const IcBubbleLines = ({ className }: { className?: string }) => (
  <svg {...P} className={className}><path d="M8 2.2c3.4 0 6 2.2 6 5s-2.6 5-6 5c-.7 0-1.4-.1-2-.3L2.6 13.4l.9-2.6C2.5 9.9 2 8.8 2 7.2c0-2.8 2.6-5 6-5Z" /><path d="M5.3 6.3h5.4M5.3 8.6h3.8" /></svg>
)

/** Notebook / document with lines and a bottom spine. */
export const IcNotebook = ({ className }: { className?: string }) => (
  <svg {...P} className={className}><path d="M3.5 1.8h8.2c.4 0 .8.4.8.8v8.9H4.6c-.6 0-1.1.5-1.1 1.1s.5 1.1 1.1 1.1h7.9V14.2H4.6c-.6 0-1.1-.5-1.1-1.1V1.8Z" /><path d="M6 4.6h4M6 6.9h4M6 9.2h2.6" /></svg>
)

/** Outline map pin. */
export const IcPin = ({ className }: { className?: string }) => (
  <svg {...P} className={className} strokeWidth={1.6}><path d="M8 14.6s-4.9-4.6-4.9-8.2a4.9 4.9 0 0 1 9.8 0c0 3.6-4.9 8.2-4.9 8.2Z" /><circle cx="8" cy="6.4" r="1.8" /></svg>
)

/** Calendar with a heavy filled header band. */
export const IcCalendar = ({ className }: { className?: string }) => (
  <svg {...P} className={className}><rect x="2" y="3" width="12" height="11" rx="1.2" /><path d="M2 3.8a.8.8 0 0 1 .8-.8h10.4a.8.8 0 0 1 .8.8V6.4H2Z" fill="currentColor" /><path d="M5 1.6v2.6M11 1.6v2.6" strokeWidth={1.8} /></svg>
)

/** Outline gauge / speedometer. */
export const IcGauge = ({ className }: { className?: string }) => (
  <svg {...P} className={className}><circle cx="8" cy="8" r="6.2" /><path d="M8 8.8 10.6 5" strokeWidth={1.7} /><circle cx="8" cy="9" r="1" fill="currentColor" stroke="none" /><path d="M4.5 9.2h.6M5.4 5.6l.4.4M8 4.1v.6" /></svg>
)

/** Outline megaphone. */
export const IcMegaphone = ({ className }: { className?: string }) => (
  <svg {...P} className={className} strokeWidth={1.7}><path d="M1.6 5.8v4.2h3l7 3.4V2.4l-7 3.4h-3Z" /><path d="M4.4 9.6l.9 3.6h1.6l-.6-3" /><path d="M13.6 6c.9.6.9 3.4 0 4" /></svg>
)

/** Collapse-sidebar arrow: "|←". */
export const IcArrowToLine = ({ className }: { className?: string }) => (
  <svg {...P} className={className} strokeWidth={1.8}><path d="M2.2 2.5v11M14 8H5.4M8.8 4.4 5.2 8l3.6 3.6" /></svg>
)
