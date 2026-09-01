'use client'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type TileOption<T extends string = string> = {
  label: string
  value: T
  icon: LucideIcon
  /** Optional second line — used by the post wizard's role tiles. */
  sub?: string
}

/**
 * Icon + label cards — the web twin of `realestate-mobile/src/components/OptionTile.tsx`.
 *
 * Multi-select when given `values` + `onToggle`, single-select with `value` +
 * `onChange`. A wrapping grid rather than fixed columns per group so a set of
 * three and a set of six keep the same column rhythm.
 */
export default function OptionTileGroup<T extends string = string>({
  options, values, onToggle, value = null, onChange, columns = 3, className,
}: {
  options: TileOption<T>[]
  values?: T[]
  onToggle?: (v: T) => void
  value?: T | null
  onChange?: (v: T) => void
  columns?: 2 | 3 | 4
  className?: string
}) {
  const multi = values !== undefined
  const cols = columns === 2 ? 'grid-cols-2' : columns === 4 ? 'grid-cols-4' : 'grid-cols-3'
  return (
    <div className={cn('grid gap-2.5', cols, className)}>
      {options.map(opt => {
        const selected = multi ? values.includes(opt.value) : value === opt.value
        const Icon = opt.icon
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => (multi ? onToggle?.(opt.value) : onChange?.(opt.value))}
            className={cn(
              'flex flex-col items-center justify-center gap-2 text-center rounded-2xl border px-2 py-4 min-h-[86px] transition-colors',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200',
              selected
                ? 'border-brand-600 border-[1.5px] bg-brand-50'
                : 'border-slate-200 bg-white hover:border-brand-200',
            )}
          >
            <Icon size={22} className={selected ? 'text-brand-600' : 'text-slate-500'} />
            <span className={cn('text-xs leading-4', selected ? 'font-bold text-brand-600' : 'font-medium text-slate-500')}>
              {opt.label}
            </span>
            {opt.sub && <span className="text-[11px] leading-3 text-slate-400">{opt.sub}</span>}
          </button>
        )
      })}
    </div>
  )
}
