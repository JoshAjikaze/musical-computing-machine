import heroListener from "@/assets/images/hero-listener.jpg"
import { cn } from "@/lib/utils"

/**
 * Hero photograph (listener with headphones) as a self-contained layer.
 * Fades into the onyx background on the left and bottom so copy stays
 * legible on top of it. Decorative — hidden from assistive tech.
 *
 * NOTE: sourced from the design mock (~850px wide). Swap in the original
 * full-resolution asset in `assets/images/hero-listener.jpg` — no code
 * changes needed.
 */
export function HeroArt({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none select-none overflow-hidden", className)}>
      <img
        src={heroListener}
        alt=""
        draggable={false}
        decoding="async"
        className="h-full w-full object-cover object-[65%_center]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-vibe-onyx via-vibe-onyx/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-vibe-onyx to-transparent" />
    </div>
  )
}
