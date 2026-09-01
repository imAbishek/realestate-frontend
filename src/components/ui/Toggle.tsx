'use client'
import { cn } from '@/lib/utils'

/** Switch row — the web twin of the mobile `Switch` inside a bordered card. */
export default function Toggle({
  label, checked, onChange, hint,
}: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex items-center justify-between gap-3 bg-white border border-slate-100 rounded-2xl px-3.5 py-3 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-slate-900">{label}</span>
        {hint && <span className="block text-xs text-slate-500 mt-0.5">{hint}</span>}
      </span>
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className={cn(
          'relative shrink-0 w-11 h-6 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-200',
          checked ? 'bg-brand-600' : 'bg-slate-200',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </label>
  )
}
