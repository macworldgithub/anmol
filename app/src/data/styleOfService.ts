// Links the event's "Style of Service" (custom fields, the client's own wording) to the service styles the
// calculator uses for each menu item (picklists like "Appetizer - Butler Style - (X - Servers)").

/** Style of Service field for each course word in a menu picklist. */
const COURSES: [RegExp, string][] = [
  [/appetizer/i, 'Appetizer'], [/main/i, 'Main Course'], [/dessert/i, 'Dessert'],
  [/cold/i, 'Cold Beverages'], [/hot/i, 'Hot Beverages'], [/snack/i, 'Snacks'],
]
const KINDS: [RegExp, string][] = [[/butler|passed/i, 'Butler'], [/action|live|carving|chai/i, 'Action'], [/display/i, 'Display'], [/family/i, 'Family'], [/buffet/i, 'Buffet']]

/** Course field and calculator style of a menu picklist ('Appetizer - Butler Style …' -> ['Appetizer', 'Butler']). */
export function menuCourseStyle(picklist: string): [string, string] {
  const course = COURSES.find(([re]) => re.test(picklist))?.[1] ?? ''
  const kind = KINDS.find(([re]) => re.test(picklist))?.[1] ?? ''
  return [course, kind]
}

/** Calculator style a Style of Service value stands for. "Passed Buffet" counts as both Butler and Buffet; values
 *  with no calculator style (Platted, Self Serve Station, Drop Off, Pick Up, Table Service, Dry Bar, Station, N/A) give none. */
export function serviceKinds(value: string): string[] {
  const v = value.toLowerCase()
  if (v.includes('passed') && v.includes('buffet')) return ['Butler', 'Buffet']
  if (/butler|passed/.test(v)) return ['Butler']
  if (/display/.test(v)) return ['Display']
  if (/action|live|carving|chai/.test(v)) return ['Action']
  if (/family/.test(v)) return ['Family']
  if (/buffet/.test(v)) return ['Buffet']
  return []
}

export type StyleMismatch = { item: string; course: string; menu: string; event: string[] }

/** Menu lines whose style is not one the event's Style of Service allows for that course. A course with no
 *  Style of Service, or only values without a calculator style, is not checked. */
export function styleMismatches(lines: { name: string; style: string }[], cf: Record<string, unknown> | undefined): StyleMismatch[] {
  const out: StyleMismatch[] = []
  for (const l of lines) {
    if (!l.style) continue
    const [course, kind] = menuCourseStyle(l.style)
    if (!course || !kind) continue
    const v = cf?.[course]
    const chosen = Array.isArray(v) ? v.map(String) : []
    const allowed = new Set(chosen.flatMap(serviceKinds))
    if (allowed.size && !allowed.has(kind)) out.push({ item: l.name, course, menu: kind, event: chosen })
  }
  return out
}
