import { Play, Pause, Music2 } from "lucide-react"
import { useAppDispatch, useAppSelector } from "@/hooks/redux"
import { togglePlay } from "@/store/slices/playerSlice"
import type { Track } from "@/store/api/vibeApi"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/**
 * Compact square-art track tile (cover, title, artist, round play button,
 * genre pill). Auth-agnostic on purpose: it only dispatches player actions,
 * so it works for signed-out visitors on the public homepage. Anything that
 * needs an account (like, playlists) lives in TrackCard's context menu.
 *
 * `onPlay` starts a *new* track (caller decides the queue). If this tile's
 * track is already the current one, the tile toggles play/pause instead.
 */
export function TrackTile({
  track,
  onPlay,
  className,
}: {
  track: Track
  onPlay: () => void
  className?: string
}) {
  const dispatch = useAppDispatch()
  const { currentTrack, isPlaying } = useAppSelector((s) => s.player)
  const isActive = currentTrack?.id === track.id
  const showPause = isActive && isPlaying

  const handlePlay = () => (isActive ? dispatch(togglePlay()) : onPlay())

  return (
    <div className={cn("group/tile shrink-0 w-[148px] sm:w-[160px]", className)} style={{ scrollSnapAlign: "start" }}>
      <button
        type="button"
        onClick={handlePlay}
        aria-label={`${showPause ? "Pause" : "Play"} ${track.title}`}
        className="relative block aspect-square w-full overflow-hidden rounded-lg bg-vibe-onyx-300 focus-vibe"
      >
        {track.coverUrl ? (
          <img
            src={track.coverUrl}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-300 group-hover/tile:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Music2 className="h-8 w-8 text-vibe-text-muted opacity-40" />
          </div>
        )}
      </button>

      <div className="mt-2.5 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-sm font-semibold leading-tight", isActive ? "text-vibe-red" : "text-white")}>
            {track.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-vibe-text-secondary">{track.artist}</p>
        </div>
        <button
          type="button"
          onClick={handlePlay}
          aria-label={`${showPause ? "Pause" : "Play"} ${track.title}`}
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vibe-red text-white transition-all hover:bg-vibe-red-hover hover:scale-105 active:scale-95"
        >
          {showPause ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
          )}
        </button>
      </div>

      {track.genre && (
        <Badge variant="secondary" className="mt-2 max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal">
          {track.genre}
        </Badge>
      )}
    </div>
  )
}
