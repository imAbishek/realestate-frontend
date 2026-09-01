'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Save, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { propertyApi, searchApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ExitDialog from '@/components/post/ExitDialog'
import { PostFormProvider } from '@/components/post/fields'
import StepSellerType from '@/components/post/StepSellerType'
import StepListingType from '@/components/post/StepListingType'
import StepPropertyDetails from '@/components/post/StepPropertyDetails'
import StepLocation from '@/components/post/StepLocation'
import StepFeatures from '@/components/post/StepFeatures'
import StepPhotos from '@/components/post/StepPhotos'
import StepDocuments from '@/components/post/StepDocuments'
import StepPreview from '@/components/post/StepPreview'
import {
  STEP_TITLES, TOTAL_STEPS, buildCreateRequest, firstIncompleteStep, hasErrors,
  initialWizardState, validateStep, type FieldErrors, type WizardState,
} from '@/lib/postWizard'
import { clearDraft, draftAgeLabel, loadDraft, saveDraft, type LoadedDraft } from '@/lib/postDraft'
import { cn } from '@/lib/utils'
import type { Amenity, City, Locality } from '@/types'

const AUTOSAVE_MS = 900

/**
 * Post-property wizard — the web twin of `realestate-mobile/app/post.tsx`.
 *
 * Same eight steps, same validation, same payload; the differences are the ones
 * the platform forces. Files come from <input type="file"> rather than the OS
 * pickers, and the draft in localStorage carries everything except the media
 * (a File handle cannot be serialised) — see `lib/postDraft.ts`.
 */
export default function PostPropertyPage() {
  const router = useRouter()
  const { isLoggedIn, user, _hasHydrated } = useAuthStore()

  const [step, setStep] = useState(1)
  const [state, setState] = useState<WizardState>(initialWizardState)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitLabel, setSubmitLabel] = useState('Submit property')

  const [cities, setCities] = useState<City[]>([])
  const [localities, setLocalities] = useState<Locality[]>([])
  const [localitiesLoading, setLocalitiesLoading] = useState(false)
  const [amenities, setAmenities] = useState<Amenity[]>([])
  const [amenitiesLoading, setAmenitiesLoading] = useState(true)

  const [exitOpen, setExitOpen] = useState(false)
  const [resumeDraft, setResumeDraft] = useState<LoadedDraft | null>(null)
  const [draftChecked, setDraftChecked] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)

  /** Autosave must not fire on the initial mount or while restoring a draft. */
  const dirty = useRef(false)
  /** Object URLs owned by the wizard — revoked when it unmounts. */
  const liveImages = useRef<WizardState['images']>([])

  const set = useCallback(<K extends keyof WizardState>(key: K, v: WizardState[K]) => {
    dirty.current = true
    setState(s => ({ ...s, [key]: v }))
    // Clear this field's error the moment it is touched. Errors keyed by
    // WizardState field is what makes this a one-liner.
    setErrors(e => {
      if (!(key in e)) return e
      const next = { ...e }
      delete next[key as string]
      return next
    })
  }, [])

  // ── Auth gate ─────────────────────────────────────────────
  useEffect(() => {
    if (_hasHydrated && !isLoggedIn) router.push('/auth/login')
  }, [_hasHydrated, isLoggedIn, router])

  // ── Reference data ────────────────────────────────────────
  useEffect(() => {
    let alive = true
    searchApi.cities()
      .then(r => { if (alive) setCities(r.data.filter(c => c.active)) })
      .catch(() => { if (alive) setCities([]) })
    searchApi.amenities()
      .then(r => { if (alive) setAmenities(r.data) })
      // soft-fail — amenities are optional, the seller can still post
      .catch(() => { if (alive) setAmenities([]) })
      .finally(() => { if (alive) setAmenitiesLoading(false) })
    return () => { alive = false }
  }, [])

  /** Seed the city so Step 4 does not open empty. */
  useEffect(() => {
    if (!cities.length) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(s => (s.cityId ? s : { ...s, cityId: cities[0].id, cityName: cities[0].name }))
  }, [cities])

  /** Localities follow the chosen city. */
  useEffect(() => {
    if (!state.cityId) return
    let alive = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalitiesLoading(true)
    searchApi.localities(state.cityId)
      .then(r => { if (alive) setLocalities(r.data) })
      .catch(() => { if (alive) setLocalities([]) })
      .finally(() => { if (alive) setLocalitiesLoading(false) })
    return () => { alive = false }
  }, [state.cityId])

  // ── Draft: offer to resume, then autosave ─────────────────
  useEffect(() => {
    if (!_hasHydrated || !user?.id || draftChecked) return
    const draft = loadDraft(user.id)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draft) setResumeDraft(draft)
    setDraftChecked(true)
  }, [_hasHydrated, user?.id, draftChecked])

  useEffect(() => {
    if (!user?.id || !draftChecked || resumeDraft || submitting) return
    if (!dirty.current) return
    const t = setTimeout(() => {
      if (saveDraft(user.id, step, state)) {
        setSavedFlash(true)
        setTimeout(() => setSavedFlash(false), 1800)
      }
    }, AUTOSAVE_MS)
    return () => clearTimeout(t)
  }, [state, step, user?.id, draftChecked, resumeDraft, submitting])

  /**
   * Release the photo previews when the wizard goes away. The ref mirrors the
   * current list so the unmount cleanup (which runs once, with the state it
   * closed over) still sees the final set.
   */
  useEffect(() => { liveImages.current = state.images }, [state.images])
  useEffect(() => () => {
    liveImages.current.forEach(img => URL.revokeObjectURL(img.previewUrl))
  }, [])

  /**
   * Has the seller actually entered anything? The city is auto-seeded, so it is
   * excluded — otherwise the wizard offers to save a "draft" the moment it opens.
   */
  const hasProgress = useMemo(() => {
    if (state.images.length || state.video || state.documents.length) return true
    // Blank out the auto-seeded and unserialisable parts on both sides, then
    // compare what is left.
    const fingerprint = (s: WizardState) =>
      JSON.stringify({ ...s, cityId: null, cityName: '', images: [], video: null, documents: [] })
    return fingerprint(state) !== fingerprint(initialWizardState)
  }, [state])

  const saveNow = useCallback(() => (user?.id ? saveDraft(user.id, step, state) : false), [user, step, state])

  // ── Navigation ────────────────────────────────────────────
  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'auto' })

  /**
   * Put the first thing they need to fix on screen. Fields tag themselves with
   * `data-field`, so "first" is the topmost errored control in the document,
   * not the first key validateStep happened to write.
   */
  const scrollToFirstError = (errs: FieldErrors) => {
    const nodes = Object.keys(errs)
      .map(k => document.querySelector<HTMLElement>(`[data-field="${k}"]`))
      .filter((n): n is HTMLElement => !!n)
    if (!nodes.length) return
    nodes.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
    nodes[0].scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const goNext = () => {
    const errs = validateStep(step, state)
    if (hasErrors(errs)) {
      setErrors(errs)
      // The nodes only carry their errors after this render commits.
      setTimeout(() => scrollToFirstError(errs), 0)
      return
    }
    if (step >= TOTAL_STEPS) return
    setErrors({})
    setStep(step + 1)
    scrollTop()
  }

  const goBack = () => {
    if (step <= 1) { setExitOpen(true); return }
    // Going back is not a failed submission — drop any errors so the previous
    // step does not open pre-reddened.
    setErrors({})
    setStep(step - 1)
    scrollTop()
  }

  const jumpTo = (target: number) => { setErrors({}); setStep(target); scrollTop() }

  // ── Submit ────────────────────────────────────────────────
  const submit = async () => {
    // An earlier step can only be incomplete if they jumped back and cleared
    // something, so this is a bounce, not the normal path.
    const incomplete = firstIncompleteStep(state)
    if (incomplete) {
      const stepErrors = validateStep(incomplete, state)
      const first = Object.values(stepErrors)[0] ?? 'Please review your listing.'
      toast.error(`Step ${incomplete}: ${first}`)
      setStep(incomplete)
      setErrors(stepErrors)
      scrollTop()
      return
    }
    const errs = validateStep(TOTAL_STEPS, state)
    if (hasErrors(errs)) {
      setErrors(errs)
      setTimeout(() => scrollToFirstError(errs), 0)
      return
    }

    setSubmitting(true)
    setSubmitLabel('Creating listing…')
    try {
      const { data: created } = await propertyApi.create(buildCreateRequest(state))

      let uploaded = 0
      // The cover flag rides on the first image that actually lands, not the
      // first we try — otherwise one failed upload leaves the listing coverless.
      let coverSet = false
      for (let i = 0; i < state.images.length; i++) {
        setSubmitLabel(`Uploading photos ${i + 1}/${state.images.length}`)
        try {
          await propertyApi.uploadImage(created.id, state.images[i].file, !coverSet)
          coverSet = true
          uploaded++
        } catch {
          // skip one bad image, keep going — a partial gallery beats a lost listing
        }
      }

      // The video is one big upload — its own step so the label does not sit on
      // "Uploading photos 8/8" for another two minutes.
      let videoFailed = false
      if (state.video) {
        setSubmitLabel('Uploading video…')
        try {
          await propertyApi.uploadVideo(created.id, state.video.file)
        } catch {
          videoFailed = true
        }
      }

      setSubmitLabel('Finishing up…')
      for (const doc of state.documents) {
        try {
          await propertyApi.uploadDocument(created.id, doc.file, doc.docType, doc.label)
        } catch {
          // documents are optional — never block a submitted listing on one
        }
      }

      if (user?.id) clearDraft(user.id)

      const shortfall = state.images.length - uploaded
      const problems: string[] = []
      if (shortfall > 0) problems.push(`${shortfall} photo${shortfall === 1 ? '' : 's'}`)
      if (videoFailed) problems.push('the video')

      toast.success(
        problems.length
          ? `Listing submitted, but ${problems.join(' and ')} could not be uploaded — add ${problems.length > 1 ? 'them' : 'it'} again from your dashboard.`
          : "Submitted for review. We'll notify you the moment it goes live.",
        { duration: 6000 },
      )
      router.push('/dashboard')
    } catch (e: unknown) {
      toast.error(extractError(e) ?? 'Could not submit listing. Please try again.')
    } finally {
      setSubmitting(false)
      setSubmitLabel('Submit property')
    }
  }

  // ── Render ────────────────────────────────────────────────
  if (!_hasHydrated || !draftChecked) {
    return <div className="min-h-screen bg-slate-50 grid place-items-center text-sm text-slate-400">Loading…</div>
  }
  if (!isLoggedIn) return null

  const selectedLocality = localities.find(l => l.id === state.localityId) ?? null
  const isLast = step === TOTAL_STEPS

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      {/* Brand header — mirrors the app's solid green bar + brass progress fill */}
      <div className="bg-brand-600">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <button type="button" onClick={goBack} aria-label="Back" className="text-white">
            <ArrowLeft size={22} />
          </button>
          <div className="text-center">
            <p className="text-base font-bold text-white leading-5">Post Property</p>
            <p className="text-[11px] text-white/70 mt-px">
              {savedFlash ? 'Draft saved' : `Step ${step} of ${TOTAL_STEPS} · ${STEP_TITLES[step]}`}
            </p>
          </div>
          <button type="button" onClick={() => setExitOpen(true)} aria-label="Close" className="text-white">
            <X size={22} />
          </button>
        </div>
      </div>
      <div className="h-[3px] bg-slate-200">
        <div className="h-full bg-accent-400 transition-all" style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
      </div>

      {/* Step rail — desktop only; a wide screen can afford to show the shape of
          the whole flow, which a phone cannot. Completed steps are clickable. */}
      <nav className="hidden md:block bg-white border-b border-slate-100">
        <ol className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-1">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map(n => (
            <li key={n} className="flex-1 min-w-0">
              <button type="button" disabled={n > step} onClick={() => jumpTo(n)}
                className={cn(
                  'w-full text-left group',
                  n > step ? 'cursor-default' : 'cursor-pointer',
                )}>
                <span className={cn('block h-1 rounded-full transition-colors',
                  n < step ? 'bg-brand-600' : n === step ? 'bg-accent-400' : 'bg-slate-200')} />
                <span className={cn('block text-[11px] mt-1.5 truncate',
                  n === step ? 'text-brand-600 font-bold'
                    : n < step ? 'text-slate-500 font-medium group-hover:text-brand-600'
                    : 'text-slate-300')}>
                  {STEP_TITLES[n]}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <main className="max-w-3xl mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-soft p-5 sm:p-7">
          <PostFormProvider errors={errors}>
            {step === 1 && <StepSellerType state={state} set={set} />}
            {step === 2 && <StepListingType state={state} set={set} />}
            {step === 3 && <StepPropertyDetails state={state} set={set} />}
            {step === 4 && (
              <StepLocation state={state} set={set} cities={cities}
                localities={localities} localitiesLoading={localitiesLoading} />
            )}
            {step === 5 && <StepFeatures state={state} set={set} amenities={amenities} loading={amenitiesLoading} />}
            {step === 6 && <StepPhotos state={state} set={set} />}
            {step === 7 && <StepDocuments state={state} set={set} />}
            {step === 8 && (
              <StepPreview state={state} set={set} locality={selectedLocality} onJumpToStep={jumpTo} />
            )}
          </PostFormProvider>
        </div>
      </main>

      {/* Sticky footer — the app's Back / Continue pair, accent CTA until the
          last step where submitting is the brand action. */}
      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-card">
        <div className="max-w-3xl mx-auto px-4 pt-3.5 pb-4">
          <div className="flex gap-2.5">
            {step > 1 && (
              <button type="button" onClick={goBack} disabled={submitting}
                className="px-7 rounded-xl border border-slate-200 bg-white text-[13px] font-bold text-slate-500 disabled:opacity-60">
                Back
              </button>
            )}
            <button type="button" onClick={isLast ? submit : goNext} disabled={submitting}
              className={cn(
                'flex-1 rounded-xl py-4 text-[13px] font-bold tracking-wide transition-colors disabled:opacity-90',
                isLast ? 'bg-brand-600 hover:bg-brand-800 text-white' : 'bg-accent-400 hover:bg-accent-600 text-white',
              )}>
              {submitting ? submitLabel : isLast ? 'Submit property' : 'Continue'}
            </button>
          </div>

          {!isLast && hasProgress && (
            <button type="button"
              onClick={() => {
                const ok = saveNow()
                if (ok) toast.success('Draft saved — come back any time.')
                else toast.error('Could not save this draft in your browser. Your progress stays on this page until you leave.')
              }}
              className="w-full flex items-center justify-center gap-1.5 pt-3 text-[13px] font-semibold text-slate-500 hover:text-brand-600">
              <Save size={15} />Save draft
            </button>
          )}
        </div>
      </div>

      <ExitDialog
        open={exitOpen}
        canSave={hasProgress}
        onClose={() => setExitOpen(false)}
        onSaveExit={() => { saveNow(); setExitOpen(false); router.push('/') }}
        onDiscard={() => { if (user?.id) clearDraft(user.id); setExitOpen(false); router.push('/') }}
      />

      <ConfirmDialog
        open={!!resumeDraft}
        title="Resume your draft?"
        message={resumeDraft
          ? `You left a listing unfinished ${draftAgeLabel(resumeDraft.savedAt)} — pick up at step ${resumeDraft.step} of ${TOTAL_STEPS}.${
              resumeDraft.mediaDropped ? ' Photos and documents are not saved in the browser, so you will need to add them again.' : ''}`
          : undefined}
        confirmLabel="Resume"
        cancelLabel="Start fresh"
        onConfirm={() => {
          if (!resumeDraft) return
          setState(resumeDraft.state)
          setStep(resumeDraft.step)
          setResumeDraft(null)
        }}
        onClose={() => {
          if (user?.id) clearDraft(user.id)
          setResumeDraft(null)
        }}
      />
    </div>
  )
}

/** API error message if present, else plain-Error message (buildCreateRequest throws those). */
function extractError(e: unknown): string | null {
  if (typeof e === 'object' && e && 'response' in e) {
    const r = (e as { response?: { data?: { message?: string; fieldErrors?: Record<string, string> } } }).response
    return r?.data?.message ?? (r?.data?.fieldErrors ? Object.values(r.data.fieldErrors)[0] : null) ?? null
  }
  if (e instanceof Error && e.message) return e.message
  return null
}
