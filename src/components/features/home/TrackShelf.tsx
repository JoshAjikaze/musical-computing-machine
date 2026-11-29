import { Link } from "react-router-dom"
import { ArrowRight, Music2 } from "lucide-react"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { TrackTile } from "@/components/app/TrackTile"
import type { Track } from "@/store/api/vibeApi"
import { cn } from "@/lib/utils"

/**
 * Titled, horizontally-scrolling row of TrackTiles with loading / error /
 * empty states and a "See all" link. Reusable anywhere a public shelf of
 * tracks is needed.
 */
export function TrackShelf({
  id,
  title,
  subtitle,
  seeAllTo,
  tracks,
  isLoading,
  isError,
  emptyLabel = "No tracks to show yet",
  onPlayTrack,
  className,
}: {
  id?: string
  title: string
  subtitle?: string
  seeAllTo?: string
  tracks: Track[]
  isLoading: boolean
  isError?: boolean
  emptyLabel?: string
  onPlayTrack: (track: Track, queue: Track[]) => void
  className?: string
}) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn("min-w-0 scroll-mt-24", className)}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id ? `${id}-title` : undefined} className="font-heading text-2xl font-bold text-white md:text-[1.7rem]">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-sm text-vibe-text-secondary">{subtitle}</p>}
        </div>
        {seeAllTo && (
          <Link
            to={seeAllTo}
            className="mt-1.5 flex shrink-0 items-center gap-1.5 text-sm font-medium text-vibe-red transition-colors hover:text-vibe-red-hover"
          >
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="flex gap-4 pb-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-[148px] shrink-0 sm:w-[160px]">
              <div className="mb-2.5 aspect-square animate-pulse rounded-lg bg-vibe-onyx-300" />
              <div className="mb-1.5 h-3 w-3/4 animate-pulse rounded bg-vibe-onyx-300" />
              <div className="h-2.5 w-1/2 animate-pulse rounded bg-vibe-onyx-300" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <EmptyRow label="Couldn't load tracks. Please try again shortly." />
      ) : tracks.length === 0 ? (
        <EmptyRow label={emptyLabel} />
      ) : (
        <ScrollArea className="w-full" orientation="horizontal">
          <div className="flex gap-4 pb-4" style={{ scrollSnapType: "x proximity" }}>
            {tracks.map((track) => (
              <TrackTile key={track.id} track={track} onPlay={() => onPlayTrack(track, tracks)} />
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
    </section>
  )
}

function EmptyRow({ label }: { label: string }) {
  return (
    <div className="flex h-[200px] items-center justify-center gap-3 rounded-lg border border-dashed border-vibe-onyx-400 text-sm text-vibe-text-muted">
      <Music2 className="h-5 w-5 opacity-50" />
      {label}
    </div>
  )
}
