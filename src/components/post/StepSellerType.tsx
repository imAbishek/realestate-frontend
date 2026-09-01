'use client'
import { Briefcase, Building2, CheckCircle2, UserCircle2, type LucideIcon } from 'lucide-react'
import { CounterField, Divider, FieldError, SectionLabel, StepHeading, fieldAttr, useFieldError } from './fields'
import { cn } from '@/lib/utils'
import type { WizardState } from '@/lib/postWizard'
import type { ListedBy } from '@/types'

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

const OPTIONS: { value: ListedBy; title: string; sub: string; icon: LucideIcon }[] = [
  { value: 'OWNER',    title: 'Owner',              sub: "I'm posting my own property",       icon: UserCircle2 },
  { value: 'PROMOTER', title: 'Builder / Promoter', sub: "I'm a builder or developer",        icon: Building2 },
  { value: 'AGENT',    title: 'Agent',              sub: "I'm listing on behalf of an owner", icon: Briefcase },
]

/**
 * Step 1 — who is posting.
 *
 * Builders are not routed to a separate form: the builder-only fields simply
 * unfold here and every seller walks the same eight steps.
 */
export default function StepSellerType({ state, set }: { state: WizardState; set: Setter }) {
  const error = useFieldError('listedBy')
  return (
    <div>
      <StepHeading title="Who are you listing as?" subtitle="This helps us personalise your listing experience." />

      <div className="grid gap-3" {...fieldAttr('listedBy')}>
        {OPTIONS.map(o => {
          const selected = state.listedBy === o.value
          const Icon = o.icon
          return (
            <button key={o.value} type="button" onClick={() => set('listedBy', o.value)} aria-pressed={selected}
              className={cn(
                'flex items-center gap-3.5 p-4 rounded-2xl border text-left transition-colors shadow-soft',
                selected ? 'border-brand-600 border-[1.5px] bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300',
              )}>
              <span className={cn('w-11 h-11 shrink-0 rounded-full grid place-items-center',
                selected ? 'bg-brand-600' : 'bg-brand-50')}>
                <Icon size={22} className={selected ? 'text-white' : 'text-brand-600'} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-bold text-slate-900">{o.title}</span>
                <span className="block text-xs text-slate-500 mt-0.5">{o.sub}</span>
              </span>
              {selected && <CheckCircle2 size={22} className="text-brand-600 shrink-0" />}
            </button>
          )
        })}
      </div>
      <FieldError message={error} />

      {state.listedBy === 'PROMOTER' && (
        <>
          <Divider />
          <SectionLabel hint="Shown on your listings so buyers know who they are dealing with.">
            About your business
          </SectionLabel>
          <CounterField label="Project / Company name" name="promoterProjectName" required max={80}
            placeholder="e.g. Sunrise Greens Phase 2"
            value={state.promoterProjectName} onChange={v => set('promoterProjectName', v)} />
          <CounterField label="Years of experience" name="promoterYearsExperience" required numeric maxLength={2}
            placeholder="e.g. 8"
            value={state.promoterYearsExperience} onChange={v => set('promoterYearsExperience', v)} />
          <CounterField label="Projects delivered" numeric maxLength={4} placeholder="e.g. 12"
            value={state.promoterTotalProjects} onChange={v => set('promoterTotalProjects', v)} />
          <CounterField label="Cities you are active in" max={120} placeholder="Coimbatore, Tirupur"
            value={state.promoterCitiesActive} onChange={v => set('promoterCitiesActive', v)} />
          <CounterField label="RERA ID" max={60} uppercase
            hint="Optional, but listings with a RERA ID get reviewed faster."
            placeholder="TN/01/Building/0000/2024"
            value={state.promoterReraId} onChange={v => set('promoterReraId', v)} />
        </>
      )}
    </div>
  )
}
