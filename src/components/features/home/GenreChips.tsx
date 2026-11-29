import { ChevronDown } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

const chip =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-vibe"

/**
 * Pill filter row. `primary` chips render inline; `overflow` chips collapse
 * into a "More" dropdown. Controlled — the parent owns the selected value.
 */
export function GenreChips({
  primary,
  overflow = [],
  value,
  onChange,
  className,
}: {
  primary: readonly string[]
  overflow?: readonly string[]
  value: string
  onChange: (genre: string) => void
  className?: string
}) {
  const overflowActive = overflow.includes(value)

  return (
    <div
      role="group"
      aria-label="Filter by genre"
      className={cn("flex items-center gap-3 overflow-x-auto py-1 scrollbar-vibe", className)}
    >
      {primary.map((g) => {
        const active = g === value
        return (
          <button
            key={g}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(g)}
            className={cn(
              chip,
              active
                ? "border-vibe-red bg-vibe-red text-white shadow-[0_0_20px_-4px_rgba(200,16,46,0.7)]"
                : "border-vibe-onyx-400 bg-vibe-onyx-100/60 text-vibe-text-primary hover:border-vibe-text-muted"
            )}
          >
            {g}
          </button>
        )
      })}

      {overflow.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              chip,
              overflowActive
                ? "border-vibe-red bg-vibe-red text-white"
                : "border-vibe-onyx-400 bg-vibe-onyx-100/60 text-vibe-text-primary hover:border-vibe-text-muted"
            )}
          >
            {overflowActive ? value : "More"}
            <ChevronDown className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {overflow.map((g) => (
              <DropdownMenuItem key={g} active={g === value} onSelect={() => onChange(g)}>
                {g}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
