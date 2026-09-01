'use client'
import { useRef, useState } from 'react'
import { CheckCircle2, FileText, Lock, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { StepHeading } from './fields'
import { cn } from '@/lib/utils'
import { docSlotsFor, type DocSlot, type WizardState } from '@/lib/postWizard'
import type { PropertyDocument } from '@/types'

/** Backend rejects anything larger (StorageService MAX_DOC_SIZE); catching it here saves a failed upload at submit. */
const MAX_DOC_BYTES = 15 * 1024 * 1024

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

/**
 * Step 7 — optional paperwork that earns the Verified badge.
 *
 * On the edit flow the listing may already carry documents. They match a slot by
 * `label` (the same label the upload wrote), which is the only thing that
 * survives the round trip — two slots deliberately share the OTHER docType.
 */
export default function StepDocuments({
  state, set, existingDocuments = [], onDeleteExistingDocument,
}: {
  state: WizardState
  set: Setter
  existingDocuments?: PropertyDocument[]
  onDeleteExistingDocument?: (documentId: string) => void
}) {
  const slots = docSlotsFor(state)
  const input = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<DocSlot | null>(null)

  const openPicker = (slot: DocSlot) => { setTarget(slot); input.current?.click() }

  const accept = (file: File | undefined) => {
    if (!file || !target) return
    const meta = slots.find(s => s.slot === target)
    if (!meta) return
    if (file.size > MAX_DOC_BYTES) {
      toast.error('Documents must be under 15 MB. Try a compressed PDF or a photo of the page.')
      return
    }
    const next = state.documents.filter(d => d.slot !== target)
    next.push({ file, name: file.name, slot: target, docType: meta.docType, label: meta.label })
    set('documents', next)
  }

  const remove = (slot: DocSlot) => set('documents', state.documents.filter(d => d.slot !== slot))

  return (
    <div>
      <StepHeading
        title="Documents & verification"
        subtitle="Optional. Uploading these gets your listing a Verified badge faster."
      />

      <input ref={input} type="file" accept="application/pdf,image/*" hidden
        onChange={e => { accept(e.target.files?.[0]); e.target.value = '' }} />

      <div className="flex gap-2.5 items-start bg-brand-50 rounded-xl p-3 mb-4">
        <Lock size={16} className="text-brand-600 shrink-0 mt-px" />
        <p className="text-xs leading-5 text-brand-800">
          Documents are private. Only the PropFind review team can open them — they are never shown to buyers.
        </p>
      </div>

      <div className="grid gap-2.5">
        {slots.map(d => {
          const picked = state.documents.find(x => x.slot === d.slot)
          const saved = existingDocuments.find(x => x.label === d.label)
          const filled = picked ?? saved
          return (
            <div key={d.slot} className={cn(
              'flex items-center gap-3 p-3.5 rounded-xl border',
              filled ? 'border-green-500 bg-green-50' : 'border-slate-200 bg-white',
            )}>
              {filled
                ? <CheckCircle2 size={22} className="text-green-600 shrink-0" />
                : <FileText size={22} className="text-brand-600 shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900">{d.label}</p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {picked ? picked.name : saved ? 'Already on this listing' : d.hint}
                </p>
              </div>
              {picked ? (
                <button type="button" onClick={() => remove(d.slot)} aria-label={`Remove ${d.label}`}>
                  <Trash2 size={18} className="text-red-600" />
                </button>
              ) : saved ? (
                onDeleteExistingDocument && (
                  <button type="button" onClick={() => onDeleteExistingDocument(saved.id)} aria-label={`Remove ${d.label}`}>
                    <Trash2 size={18} className="text-red-600" />
                  </button>
                )
              ) : (
                <button type="button" onClick={() => openPicker(d.slot)}
                  className="shrink-0 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-brand-600 bg-white hover:border-brand-300">
                  Upload
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
