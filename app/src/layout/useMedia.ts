import { useSyncExternalStore } from 'react'

/** True while the CSS media query matches; re-renders when the window crosses it. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    cb => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Below this width the sidebar becomes a slide-out menu (Tailwind's `lg`). */
export const PHONE_TABLET = '(max-width: 1023.98px)'
/** Below this width the sidebar starts collapsed to icons (Tailwind's `xl`). */
export const SMALL_LAPTOP = '(max-width: 1279.98px)'
