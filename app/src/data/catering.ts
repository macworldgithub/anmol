/** How a menu line's trays are packed (backend `catering::Packaging`). */
export type Packaging = 'tray' | 'insert' | 'vacuum'
export const PACKAGING: [Packaging, string][] = [
  ['tray', 'Full, Medium and Small Trays'], ['insert', 'Insert pans'], ['vacuum', 'Vacuum seals (sent cold)'],
]
