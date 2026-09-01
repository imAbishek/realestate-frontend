'use client'
import { cn } from '@/lib/utils'

export type ChipOption<T extends string = string> = { label: string; value: T }

/**
 * Pill chips — the web twin of `realestate-mobile/src/components/ChipRow.tsx`.
 *
 * Single-select by default (`value` + `onChange`); pass `values` + `onToggle`
 * for multi-select. Selected state is brand border + pale sage fill, matching
 * the app so a user moving between the two sees the same control.
 */
export default function ChipRow<T extends string = string>({
  label, options, value = null, onChange, values, onToggle, className, size = 'md',
}: {
  label?: string
  options: ChipOption<T>[]
  value?: T | null
  onChange?: (v: T) => void
  values?: T[]
  onToggle?: (v: T) => void
  className?: string
  size?: 'sm' | 'md'
}) {
  const multi = values !== undefined
  return (
    <div className={className}>
      {label && <p className="text-[13px] font-semibold text-slate-900 mb-2">{label}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map(opt => {
          const selected = multi ? values.includes(opt.value) : value === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              onClick={() => (multi ? onToggle?.(opt.value) : onChange?.(opt.value))}
              className={cn(
                'rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200',
                size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-[13px]',
                selected
                  ? 'border-brand-600 bg-brand-50 text-brand-600 font-bold'
                  : 'border-slate-200 bg-white text-slate-500 font-medium hover:border-brand-200',
              )}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
