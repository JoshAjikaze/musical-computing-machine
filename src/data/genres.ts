/**
 * Genre chips shown on the public homepage. The first group renders inline,
 * the rest sit behind the "More" dropdown.
 *
 * NOTE: The backend has no genre-filter endpoint yet (see dev log "Known
 * Gaps"), so chips filter the already-fetched tracks client-side by their
 * `genre` string. Names here should match what UploadPanel's GENRES allows
 * artists to pick — otherwise a chip can never match anything.
 */
export const ALL_GENRES = "All"

export const FEATURED_GENRES = ["Afrobeats", "R&B", "Hip-Hop", "Gospel", "Amapiano"] as const

export const MORE_GENRES = ["Pop", "Rock", "Electronic", "Indie", "Jazz", "Classical"] as const

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")

/** Loose genre match — tolerant of case, punctuation and "Afrobeat"/"Afrobeats". */
export function matchesGenre(trackGenre: string | undefined, selected: string): boolean {
  if (selected === ALL_GENRES) return true
  const g = norm(trackGenre ?? "")
  const c = norm(selected)
  if (!g || !c) return false
  return g.includes(c) || c.includes(g)
}
