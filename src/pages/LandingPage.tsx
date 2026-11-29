import { useEffect, useMemo, useState } from "react"
import { useLocation } from "react-router-dom"
import { useAppDispatch } from "@/hooks/redux"
import { playTrack } from "@/store/slices/playerSlice"
import { vibeApi, normaliseNewRelease, type NEW_RELEASES, type Track } from "@/store/api/vibeApi"
import { HomeHero } from "@/components/features/home/HomeHero"
import { GenreChips } from "@/components/features/home/GenreChips"
import { TrackShelf } from "@/components/features/home/TrackShelf"
import { ArtistCtaBanner } from "@/components/features/home/ArtistCtaBanner"
import { Footer } from "@/components/features/footer/Footer"
import { ALL_GENRES, FEATURED_GENRES, MORE_GENRES, matchesGenre } from "@/data/genres"

// Fetch a little more than the two shelves show so the genre filter has
// material to work with (there is no server-side genre filter yet).
const SHELF_FETCH_LIMIT = 20

/** Defensive: accept a bare array; anything else (envelope, null) → []. */
function toTracks(raw: unknown): Track[] {
  return Array.isArray(raw) ? raw.map((t: NEW_RELEASES) => normaliseNewRelease(t)) : []
}

/**
 * Public homepage ("/" for signed-out visitors). Everything here is playable
 * without an account — the discovery endpoints and /tracks/stream accept
 * anonymous requests, and playback goes through the same player slice and
 * AudioEngine as the signed-in app. The guest PlayerBar is mounted app-wide
 * by <GuestPlayerDock /> in App.tsx.
 */
export function LandingPage() {
  const dispatch = useAppDispatch()
  const { hash } = useLocation()
  const [genre, setGenre] = useState<string>(ALL_GENRES)

  const trending = vibeApi.useGetDiscoveryTrendingQuery({ limit: SHELF_FETCH_LIMIT })
  const fresh = vibeApi.useGetNewReleasesQuery({ limit: SHELF_FETCH_LIMIT })

  const trendingTracks = useMemo(
    () => toTracks(trending.data).filter((t) => matchesGenre(t.genre, genre)),
    [trending.data, genre]
  )
  const freshTracks = useMemo(
    () => toTracks(fresh.data).filter((t) => matchesGenre(t.genre, genre)),
    [fresh.data, genre]
  )

  // "/#trending" from the nav's Charts link (also works from other public pages).
  useEffect(() => {
    if (!hash) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [hash])

  const play = (track: Track, queue: Track[]) => dispatch(playTrack({ track, queue }))
  const scrollToTrending = () =>
    document.getElementById("trending")?.scrollIntoView({ behavior: "smooth", block: "start" })

  const emptyForGenre = genre === ALL_GENRES ? undefined : `No ${genre} tracks yet`

  return (
    <main className="bg-vibe-onyx">
      <HomeHero onExplore={scrollToTrending} />

      <div className="container mx-auto px-4 pb-14 pt-5 md:px-6">
        <GenreChips primary={[ALL_GENRES, ...FEATURED_GENRES]} overflow={MORE_GENRES} value={genre} onChange={setGenre} />

        <div className="mt-8 grid gap-x-12 gap-y-12 xl:grid-cols-2">
          <TrackShelf
            id="trending"
            title="Trending now"
            subtitle="The hottest sounds on Vibe Garage right now."
            seeAllTo="/collection/trending"
            tracks={trendingTracks}
            isLoading={trending.isLoading}
            isError={trending.isError}
            emptyLabel={emptyForGenre}
            onPlayTrack={play}
          />
          <TrackShelf
            id="fresh"
            title="Fresh from artists"
            subtitle="New releases and recent drops from rising talent."
            seeAllTo="/collection/new-releases"
            tracks={freshTracks}
            isLoading={fresh.isLoading}
            isError={fresh.isError}
            emptyLabel={emptyForGenre}
            onPlayTrack={play}
          />
        </div>
      </div>

      <div className="pb-14 md:pb-16">
        <ArtistCtaBanner />
      </div>

      <Footer />
    </main>
  )
}
