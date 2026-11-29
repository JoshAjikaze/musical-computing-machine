import { useState, useEffect } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Menu, X } from "lucide-react"
import { toast } from "sonner"
import { VibeGarageLogo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { HeaderSearchInput } from "@/components/app/HeaderSearchInput"
import { InstallAppDialog } from "@/components/app/InstallAppDialog"
import { cn } from "@/lib/utils"

type NavItem =
  | { label: string; to: string }
  | { label: string; onSelect: () => void }

/**
 * Public header for the homepage and the other signed-out browse pages
 * (/search, /collection/*). Sticky and in-flow — unlike the legacy fixed
 * <Navbar />, it doesn't overlay page content.
 *
 * Search reuses HeaderSearchInput with an empty basePath, so it routes to
 * the public /search page.
 */
export function HomeNavbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)

  useEffect(() => { setMobileOpen(false) }, [pathname])

  const items: NavItem[] = [
    { label: "Discover", to: "/" },
    { label: "Charts", to: "/#trending" },
    {
      // Playlists are account-bound (the Library) — signed-out visitors are
      // pointed at sign-up instead of a dead link.
      label: "Playlists",
      onSelect: () => { toast.info("Create a free account to build and save playlists"); navigate("/join") },
    },
    { label: "For Artists", to: "/join" },
  ]

  const isActive = (item: NavItem) => "to" in item && item.to === "/" && pathname === "/"

  const renderItem = (item: NavItem, mobile = false) => {
    const cls = cn(
      mobile
        ? "block w-full px-2 py-3 text-left text-base font-medium"
        : "relative flex h-[62px] items-center text-[15px] font-medium",
      "transition-colors",
      isActive(item)
        ? "text-white"
        : "text-vibe-text-primary/80 hover:text-white",
      !mobile && isActive(item) && "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-vibe-red"
    )
    return "to" in item ? (
      <Link key={item.label} to={item.to} className={cls}>{item.label}</Link>
    ) : (
      <button key={item.label} type="button" onClick={item.onSelect} className={cls}>{item.label}</button>
    )
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-vibe-onyx-400/60 bg-vibe-onyx/95 backdrop-blur-md">
        <nav className="container mx-auto flex h-[62px] items-center gap-4 px-4 md:px-6 lg:gap-8">
          <Link to="/" className="shrink-0" aria-label="Vibe Garage home">
            <VibeGarageLogo size="md" className="[&_img]:w-[150px] lg:[&_img]:w-[190px]" />
          </Link>

          <div className="hidden items-center gap-7 border-l border-vibe-onyx-400 pl-7 lg:flex">
            {items.map((i) => renderItem(i))}
          </div>

          <HeaderSearchInput
            basePath=""
            placeholder="Search songs, artists, albums…"
            className="ml-auto hidden max-w-[430px] flex-1 md:block"
            inputClassName="h-10 rounded-lg bg-vibe-onyx-100 border-vibe-onyx-400"
          />

          <div className="ml-auto flex items-center gap-2 md:ml-0 md:gap-4">
            <Link to="/login" className="hidden px-2 text-[15px] font-medium text-white transition-colors hover:text-vibe-text-secondary sm:block">
              Log in
            </Link>
            <Button asChild size="sm" rounded="md" className="h-10 px-4 text-sm normal-case tracking-normal font-semibold">
              <Link to="/join">Sign up free</Link>
            </Button>
            <button
              type="button"
              className="p-2 text-white transition-colors hover:text-vibe-text-secondary lg:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </nav>

        {mobileOpen && (
          <div className="border-t border-vibe-onyx-400 bg-vibe-onyx-100 lg:hidden">
            <div className="container mx-auto space-y-1 px-4 py-4 md:px-6">
              <HeaderSearchInput basePath="" placeholder="Search songs, artists, albums…" className="mb-2 md:hidden" inputClassName="h-10" />
              {items.map((i) => renderItem(i, true))}
              <Link to="/login" className="block px-2 py-3 text-base font-medium text-vibe-text-primary/80 hover:text-white sm:hidden">Log in</Link>
              <button type="button" onClick={() => setInstallOpen(true)} className="block w-full px-2 py-3 text-left text-base font-medium text-vibe-text-primary/80 hover:text-white">
                Download app
              </button>
              <a href="https://blog.vibegarage.com" target="_blank" rel="noopener noreferrer" className="block px-2 py-3 text-base font-medium text-vibe-text-primary/80 hover:text-white">
                Blog
              </a>
            </div>
          </div>
        )}
      </header>
      <InstallAppDialog open={installOpen} onClose={() => setInstallOpen(false)} />
    </>
  )
}
