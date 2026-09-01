import type { ReactNode } from 'react'

/**
 * Numbered section header — the web twin of the `Section` helper inside
 * `realestate-mobile/app/filters.tsx`: a brand circle carrying the step number,
 * the title, and an optional right-aligned hint.
 */
export default function NumberedSection({
  n, title, hint, children,
}: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mb-6 last:mb-0">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-[22px] h-[22px] shrink-0 rounded-full bg-brand-600 text-white text-[11px] font-bold grid place-items-center">
          {n}
        </span>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {hint && <span className="flex-1 text-right text-xs text-slate-500 truncate">{hint}</span>}
      </div>
      {children}
    </section>
  )
}
