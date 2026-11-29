import { Link } from "react-router-dom"
import { CloudUpload } from "lucide-react"
import { Button } from "@/components/ui/button"
import micArt from "@/assets/images/artist-cta-mic.jpg"

/** "Artists: share your sound…" conversion strip. Leads to the sign-up flow. */
export function ArtistCtaBanner() {
  return (
    <section aria-label="For artists" className="container mx-auto px-4 md:px-6">
      <div className="relative isolate overflow-hidden rounded-2xl border border-vibe-onyx-400 bg-gradient-to-r from-vibe-purple/25 via-vibe-onyx-100 to-vibe-onyx-100">
        <img
          src={micArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden h-full w-[34%] select-none object-cover opacity-90 md:block"
        />
        <div className="absolute inset-y-0 left-0 -z-10 hidden w-[40%] bg-gradient-to-r from-transparent via-vibe-onyx-100/60 to-vibe-onyx-100 md:block" aria-hidden="true" />

        <div className="flex flex-col gap-6 px-6 py-8 md:flex-row md:items-center md:py-9 md:pl-[38%] md:pr-10">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-xl font-bold text-white md:text-2xl">
              Artists: share your sound with new listeners.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-vibe-text-secondary md:text-base">
              Upload your music, grow your audience, and be part of a community that champions independent and emerging talent.
            </p>
          </div>

          <div className="hidden h-14 w-px bg-vibe-onyx-400 md:block" aria-hidden="true" />

          <Button asChild size="lg" rounded="md" className="h-12 shrink-0 px-6 text-base font-semibold normal-case tracking-normal">
            <Link to="/join">
              <CloudUpload className="!size-5" />
              Join as an artist
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
