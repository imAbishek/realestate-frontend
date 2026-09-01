import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Section title with the brass rule under it — the same accent bar `ui/Section`
 * uses on the marketing pages, so a section heading reads the same everywhere
 * on the site and echoes the app's own section treatment.
 */
export default function SectionHeading({
  children, icon: Icon, size = 'sm',
}: { children: string; icon?: LucideIcon; size?: 'sm' | 'lg' }) {
  return (
    <div className="mb-4">
      <h2 className={cn(
        'flex items-center gap-2 font-bold text-slate-900',
        size === 'lg' ? 'text-base' : 'text-sm',
      )}>
        {Icon && <Icon size={15} className="text-brand-600" />}
        {children}
      </h2>
      <span className="block w-8 h-[3px] rounded bg-accent-400 mt-2" />
    </div>
  )
}
