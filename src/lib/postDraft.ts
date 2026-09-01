// Local draft storage for the post-property wizard.
//
// The web twin of `realestate-mobile/src/lib/postDraft.ts`, backed by
// localStorage rather than the app's document directory. One key per signed-in
// user so a shared browser can never surface someone else's half-written listing.
//
// **Media is deliberately not persisted.** A draft is JSON, and a `File` handle
// cannot survive a page reload — the browser revokes it. So photos, the video
// and documents are dropped on save and come back empty on resume, and the
// resume prompt says so rather than letting a seller believe their eight photos
// are still attached. Everything else round-trips.

import { initialWizardState, type WizardState } from './postWizard'

const KEY_PREFIX = 'propfind-post-draft'
/** Bump when WizardState changes shape so stale drafts are dropped, not crashed on. */
const SCHEMA_VERSION = 1

/**
 * What actually goes to localStorage: the full state with the media emptied.
 * Written as empty rather than omitted so a load never has to invent the keys.
 */
type StoredDraft = {
  version: number
  savedAt: string
  step: number
  state: WizardState
}

export type LoadedDraft = { step: number; state: WizardState; savedAt: Date; mediaDropped: boolean }

const key = (userId: string) => `${KEY_PREFIX}:${userId}`

/** Write the draft. Never throws — a failed autosave must not break typing. */
export function saveDraft(userId: string, step: number, state: WizardState): boolean {
  try {
    const payload: StoredDraft = {
      version: SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      step,
      state: { ...state, images: [], video: null, documents: [] },
    }
    window.localStorage.setItem(key(userId), JSON.stringify(payload))
    return true
  } catch {
    // Private-mode quota errors land here; the in-memory wizard keeps working.
    return false
  }
}

export function loadDraft(userId: string): LoadedDraft | null {
  try {
    const raw = window.localStorage.getItem(key(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredDraft
    if (parsed?.version !== SCHEMA_VERSION || !parsed.state) {
      clearDraft(userId)
      return null
    }
    return {
      step: clampStep(parsed.step),
      // Merge over the initial state so a draft written before a new field was
      // added still hydrates — the missing key takes its default instead of
      // arriving as undefined and blowing up a `.trim()` three screens later.
      state: {
        ...initialWizardState,
        ...parsed.state,
        amenityIds: parsed.state.amenityIds ?? [],
        crops: parsed.state.crops ?? [],
        images: [],
        video: null,
        documents: [],
      },
      savedAt: new Date(parsed.savedAt),
      mediaDropped: (parsed.step ?? 1) >= 6,
    }
  } catch {
    return null
  }
}

export function clearDraft(userId: string): void {
  try {
    window.localStorage.removeItem(key(userId))
  } catch {
    // a leftover draft is harmless
  }
}

function clampStep(step: unknown): number {
  const n = Number(step)
  if (!Number.isFinite(n)) return 1
  // Never resume straight onto Preview: it reviews state the seller has not
  // seen yet, and the media it previews did not survive the save.
  return Math.min(7, Math.max(1, Math.round(n)))
}

/** "2 hours ago" / "yesterday" — the line on the resume prompt. */
export function draftAgeLabel(savedAt: Date): string {
  const mins = Math.max(0, Math.round((Date.now() - savedAt.getTime()) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}
