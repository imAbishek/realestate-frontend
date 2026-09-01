'use client'
import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Collapsible facet row — the web twin of `ExpandRow` in the mobile filter
 * screen. Label + icon on the left, a one-line summary of the current value on
 * the right, body revealed on click.
 */
export default function ExpandRow({
  label, icon: Icon, summary, expanded, onToggle, last, children,
}: {
  label: string
  icon: LucideIcon
  summary: string
  expanded: boolean
  onToggle: () => void
  last?: boolean
  children: ReactNode
}) {
  return (
    <div className={cn(!last && 'border-b border-slate-100')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full flex items-center gap-2.5 py-3.5 text-left"
      >
        <Icon size={18} className="text-brand-600 shrink-0" />
        <span className="flex-1 text-sm font-medium text-slate-900">{label}</span>
        <span className="text-[13px] text-slate-500 truncate max-w-[130px]">{summary}</span>
        {expanded ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
      </button>
      {expanded && <div className="pb-3">{children}</div>}
    </div>
  )
}
