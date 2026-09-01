'use client'
import { useEffect } from 'react'
import { LogOut, Save } from 'lucide-react'

/**
 * Leaving the wizard has three answers, not two — ConfirmDialog only offers
 * two. "Save & exit" is the default because the flow promises a resumable
 * draft, and discarding is the destructive one that has to be chosen
 * deliberately.
 */
export default function ExitDialog({
  open, onClose, onSaveExit, onDiscard, canSave,
}: {
  open: boolean
  onClose: () => void
  onSaveExit: () => void
  onDiscard: () => void
  /** Nothing filled in yet — offering to save an empty draft is noise. */
  canSave: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div role="dialog" aria-modal className="relative w-full max-w-sm bg-white rounded-2xl shadow-card p-6 text-center">
        <span className="mx-auto w-13 h-13 p-3.5 grid place-items-center rounded-full bg-brand-50 border border-brand-100">
          <LogOut size={24} className="text-brand-600" />
        </span>
        <h3 className="text-base font-bold text-slate-900 mt-3">Leave this listing?</h3>
        <p className="text-sm text-slate-500 mt-1.5 mb-5">
          {canSave
            ? 'Save it as a draft and pick up exactly where you left off.'
            : 'Nothing has been filled in yet, so there is nothing to save.'}
        </p>

        {canSave && (
          <button type="button" onClick={onSaveExit}
            className="w-full flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-800 text-white rounded-xl py-3.5 text-[13px] font-bold transition-colors">
            <Save size={17} />Save draft &amp; exit
          </button>
        )}
        <button type="button" onClick={onDiscard}
          className="w-full mt-2.5 rounded-xl py-3.5 text-[13px] font-bold text-red-600 border border-red-200 bg-red-50 hover:bg-red-100 transition-colors">
          {canSave ? 'Discard listing' : 'Leave'}
        </button>
        <button type="button" onClick={onClose}
          className="w-full mt-1 py-3.5 text-[13px] font-semibold text-slate-500 hover:text-slate-700">
          Keep editing
        </button>
      </div>
    </div>
  )
}
