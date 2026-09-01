'use client'
import { Minus, Plus } from 'lucide-react'

/** −/+ counter, matching the mobile parking-slot stepper. */
export default function Stepper({
  value, onChange, min = 0, max = 20, label,
}: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-white border border-slate-100 rounded-2xl px-3.5 py-2.5">
      {label && <span className="text-[13px] font-medium text-slate-900">{label}</span>}
      <div className="flex items-center gap-3 ml-auto">
        <button type="button" aria-label="Decrease" disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="w-8 h-8 grid place-items-center rounded-full border border-slate-200 text-slate-600 disabled:opacity-40 hover:border-brand-300">
          <Minus size={15} />
        </button>
        <span className="w-6 text-center text-sm font-bold text-slate-900 tabular-nums">{value}</span>
        <button type="button" aria-label="Increase" disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="w-8 h-8 grid place-items-center rounded-full border border-slate-200 text-slate-600 disabled:opacity-40 hover:border-brand-300">
          <Plus size={15} />
        </button>
      </div>
    </div>
  )
}
