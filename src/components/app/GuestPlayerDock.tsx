import { useLocation } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { useAppSelector } from "@/hooks/redux"
import { PlayerBar } from "@/components/app/PlayerBar"

// Routes that already own their chrome (auth screens) or render their own
// PlayerBar inside a shell.
const OWNS_CHROME = ["/login", "/join", "/verify", "/forgot-password", "/app", "/listen", "/admin"]

/**
 * True when a signed-out visitor has started a track on a public page and
 * should see the guest PlayerBar docked at the bottom. Exported so other
 * fixed-position UI (ConsentBanner) can sit above it.
 */
export function useGuestDockVisible() {
  const { pathname } = useLocation()
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated)
  const hasTrack = useAppSelector((s) => !!s.player.currentTrack)
  return !isAuthenticated && hasTrack && !OWNS_CHROME.some((p) => pathname.startsWith(p))
}

/**
 * Mounted once in App (outside <Routes>) so playback controls follow the
 * visitor across public pages — /, /track/:id, /artist/:username, /search —
 * instead of audio playing with no way to pause it. Reserves its own height
 * in the flow so it never covers the footer.
 */
export function GuestPlayerDock() {
  const visible = useGuestDockVisible()
  return (
    <>
      {visible && <div aria-hidden="true" className="h-[61px]" />}
      <AnimatePresence>
        {visible && (
          <motion.div
            key="guest-dock"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-0 bottom-0 z-50"
          >
            <PlayerBar guest />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
