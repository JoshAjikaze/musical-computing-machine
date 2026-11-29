import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { HeroArt } from "./HeroArt"

const container = { hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } } }
const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const } },
}

/** Landing hero — eyebrow, headline, supporting copy and the two primary CTAs. */
export function HomeHero({ onExplore }: { onExplore: () => void }) {
  return (
    <section aria-label="Hero" className="relative isolate overflow-hidden bg-vibe-onyx">
      {/* Photo: right-hand half on desktop, full-bleed dimmed backdrop on mobile */}
      <HeroArt className="absolute inset-y-0 right-0 -z-10 w-full opacity-45 md:w-[62%] md:opacity-100" />
      <div className="absolute inset-0 -z-10 bg-hero-radial opacity-60" aria-hidden="true" />

      <div className="container mx-auto px-4 py-12 md:px-6 md:py-16 lg:py-20">
        <motion.div variants={container} initial="hidden" animate="show" className="max-w-[640px]">
          <motion.div variants={item} className="mb-5 flex items-center gap-4">
            <span className="text-[11px] font-medium uppercase tracking-[0.3em] text-vibe-text-primary sm:text-xs">
              A home for independent music
            </span>
            <span className="hidden h-px w-14 bg-vibe-red sm:block" />
          </motion.div>

          <motion.h1
            variants={item}
            className="font-heading text-[2.6rem] font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-[4.1rem]"
          >
            Find your next favourite sound.
          </motion.h1>

          <motion.p variants={item} className="mt-5 max-w-[520px] text-base leading-relaxed text-vibe-text-primary/90 md:text-lg">
            Discover new music, explore rising artists, and find your people in a community where every sound matters.
          </motion.p>

          <motion.div variants={item} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              rounded="md"
              onClick={onExplore}
              className="h-12 normal-case tracking-normal text-base font-semibold px-6"
            >
              <Play className="fill-current" />
              Explore trending music
            </Button>
            <Button
              asChild
              size="lg"
              rounded="md"
              variant="ghost"
              className="h-12 border border-white/80 px-6 text-base font-semibold normal-case tracking-normal text-white hover:bg-white/10 hover:text-white"
            >
              <Link to="/join">Create your free account</Link>
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
