'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { propertyApi, searchApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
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
  initialWizardState, stateFromDetail, validateStep,
  type FieldErrors, type WizardState,
} from '@/lib/postWizard'
import { cn } from '@/lib/utils'
import type {
  Amenity, City, Locality, PropertyDetail, PropertyDocument, PropertyImage,
} from '@/types'

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  ACTIVE:         { label: 'Active',        cls: 'bg-green-50 text-green-700 border-green-200' },
  PENDING_REVIEW: { label: 'Under review',  cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  REJECTED:       { label: 'Rejected',      cls: 'bg-red-50   text-red-700   border-red-200' },
  EXPIRED:        { label: 'Expired',       cls: 'bg-slate-50 text-slate-500 border-slate-200' },
  DRAFT:          { label: 'Draft',         cls: 'bg-slate-50 text-slate-500 border-slate-200' },
  SOLD_RENTED:    { label: 'Sold / Rented', cls: 'bg-brand-50 text-brand-800 border-brand-200' },
}

/**
 * Edit an existing listing — the same eight-step wizard as
 * `post-property/page.tsx`, seeded from the saved listing.
 *
 * The differences from creating are all consequences of the listing already
 * existing:
 *  - state comes from `stateFromDetail`, so an edit that touches one field
 *    re-sends the rest unchanged instead of nulling it;
 *  - photos, the video and documents already on the server are shown beside the
 *    pickers and deleted through their own endpoints — a `File` cannot be
 *    rebuilt from a URL, so they can never join the wizard's own lists;
 *  - there is no draft. A draft exists to survive leaving a form that has no
 *    server-side record yet; this one has had one since the day it was posted.
 */
export default function EditPropertyPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { isLoggedIn, _hasHydrated } = useAuthStore()

  const [step, setStep] = useState(1)
  const [state, setState] = useState<WizardState>(initialWizardState)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [fetching, setFetching] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitLabel, setSubmitLabel] = useState('Save changes')

  const [property, setProperty] = useState<PropertyDetail | null>(null)
  const [savedImages, setSavedImages] = useState<PropertyImage[]>([])
  const [savedVideoUrl, setSavedVideoUrl] = useState<string | null>(null)
  const [savedDocuments, setSavedDocuments] = useState<PropertyDocument[]>([])

  const [cities, setCities] = useState<City[]>([])
  const [localities, setLocalities] = useState<Locality[]>([])
  const [localitiesLoading, setLocalitiesLoading] = useState(false)
  const [amenities, setAmenities] = useState<Amenity[]>([])
  const [amenitiesLoading, setAmenitiesLoading] = useState(true)

  const [leaveOpen, setLeaveOpen] = useState(false)

  /** Object URLs owned by this page — revoked when it unmounts. */
  const liveImages = useRef<WizardState['images']>([])

  const set = useCallback(<K extends keyof WizardState>(key: K, v: WizardState[K]) => {
    setState(s => ({ ...s, [key]: v }))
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
    searchApi.amenities()
      .then(r => { if (alive) setAmenities(r.data) })
      .catch(() => { if (alive) setAmenities([]) })
      .finally(() => { if (alive) setAmenitiesLoading(false) })
    return () => { alive = false }
  }, [])

  // ── The listing itself ────────────────────────────────────
  useEffect(() => {
    if (!_hasHydrated || !isLoggedIn || !id) return
    let alive = true
    ;(async () => {
      try {
        const { data: p } = await propertyApi.getMyById(id)
        // The listing names its city and locality by slug; the wizard works in
        // ids, so both lists have to be resolved before the state is built.
        const { data: cityList } = await searchApi.cities()
        const city = cityList.find(c => c.slug === p.citySlug) ?? null
        let locs: Locality[] = []
        if (city) {
          try { locs = (await searchApi.localities(city.id)).data } catch { locs = [] }
        }
        const locality = locs.find(l => l.slug === p.localitySlug) ?? null
        if (!alive) return

        setCities(cityList)
        setLocalities(locs)
        setProperty(p)
        setSavedImages(p.images)
        setSavedVideoUrl(p.videoUrl)
        setSavedDocuments(p.documents ?? [])
        setState(stateFromDetail(p, locality?.id ?? null, city?.id ?? null))
      } catch {
        if (!alive) return
        toast.error('Failed to load property')
        router.push('/dashboard')
      } finally {
        if (alive) setFetching(false)
      }
    })()
    return () => { alive = false }
  }, [_hasHydrated, isLoggedIn, id, router])

  /** Localities follow the chosen city once the seller changes it. */
  const cityId = state.cityId
  useEffect(() => {
    if (!cityId || fetching) return
    let alive = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalitiesLoading(true)
    searchApi.localities(cityId)
      .then(r => { if (alive) setLocalities(r.data) })
      .catch(() => { if (alive) setLocalities([]) })
      .finally(() => { if (alive) setLocalitiesLoading(false) })
    return () => { alive = false }
  }, [cityId, fetching])

  useEffect(() => { liveImages.current = state.images }, [state.images])
  useEffect(() => () => {
    liveImages.current.forEach(img => URL.revokeObjectURL(img.previewUrl))
  }, [])

  // ── Saved-media deletions — these hit the server immediately ──
  // A photo removed here is gone whether or not the seller goes on to save the
  // form; that is what the delete endpoints do, and pretending otherwise would
  // mean holding a "pending deletions" list that a browser refresh discards.
  const deleteSavedImage = async (imageId: string) => {
    try {
      await propertyApi.deleteImage(id, imageId)
      setSavedImages(prev => prev.filter(i => i.id !== imageId))
      toast.success('Photo removed')
    } catch { toast.error('Could not remove photo') }
  }

  /**
   * Promote a saved photo to cover. Server-side and immediate, like the
   * deletions above — there is no local flag to defer, and the response is the
   * authoritative flag set.
   */
  const makeSavedCover = async (imageId: string) => {
    try {
      await propertyApi.setPrimaryImage(id, imageId)
      setSavedImages(prev => prev.map(i => ({ ...i, isPrimary: i.id === imageId })))
      toast.success('Cover photo updated')
    } catch { toast.error('Could not change the cover photo') }
  }

  const deleteSavedVideo = async () => {
    try {
      await propertyApi.deleteVideo(id)
      setSavedVideoUrl(null)
      toast.success('Video removed')
    } catch { toast.error('Could not remove video') }
  }

  const deleteSavedDocument = async (documentId: string) => {
    try {
      await propertyApi.deleteDocument(id, documentId)
      setSavedDocuments(prev => prev.filter(d => d.id !== documentId))
      toast.success('Document removed')
    } catch { toast.error('Could not remove document') }
  }

  // ── Navigation ────────────────────────────────────────────
  const validateOpts = { savedImageCount: savedImages.length }
  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'auto' })

  const scrollToFirstError = (errs: FieldErrors) => {
    const nodes = Object.keys(errs)
      .map(k => document.querySelector<HTMLElement>(`[data-field="${k}"]`))
      .filter((n): n is HTMLElement => !!n)
    if (!nodes.length) return
    nodes.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
    nodes[0].scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const goNext = () => {
    const errs = validateStep(step, state, validateOpts)
    if (hasErrors(errs)) {
      setErrors(errs)
      setTimeout(() => scrollToFirstError(errs), 0)
      return
    }
    if (step >= TOTAL_STEPS) return
    setErrors({})
    setStep(step + 1)
    scrollTop()
  }

  const goBack = () => {
    if (step <= 1) { setLeaveOpen(true); return }
    setErrors({})
    setStep(step - 1)
    scrollTop()
  }

  const jumpTo = (target: number) => { setErrors({}); setStep(target); scrollTop() }

  // ── Save ──────────────────────────────────────────────────
  const save = async () => {
    const incomplete = firstIncompleteStep(state, validateOpts)
    if (incomplete) {
      const stepErrors = validateStep(incomplete, state, validateOpts)
      const first = Object.values(stepErrors)[0] ?? 'Please review your listing.'
      toast.error(`Step ${incomplete}: ${first}`)
      setStep(incomplete)
      setErrors(stepErrors)
      scrollTop()
      return
    }
    const errs = validateStep(TOTAL_STEPS, state, validateOpts)
    if (hasErrors(errs)) {
      setErrors(errs)
      setTimeout(() => scrollToFirstError(errs), 0)
      return
    }

    setSubmitting(true)
    setSubmitLabel('Saving changes…')
    try {
      await propertyApi.update(id, buildCreateRequest(state))

      let uploaded = 0
      // Only promote a new photo to cover when the listing has none left —
      // otherwise editing the title would silently reshuffle the gallery.
      let coverSet = savedImages.length > 0
      for (let i = 0; i < state.images.length; i++) {
        setSubmitLabel(`Uploading photos ${i + 1}/${state.images.length}`)
        try {
          await propertyApi.uploadImage(id, state.images[i].file, !coverSet)
          coverSet = true
          uploaded++
        } catch {
          // skip one bad image, keep going — a partial gallery beats a lost edit
        }
      }

      let videoFailed = false
      if (state.video) {
        setSubmitLabel('Uploading video…')
        try {
          await propertyApi.uploadVideo(id, state.video.file)
        } catch { videoFailed = true }
      }

      setSubmitLabel('Finishing up…')
      for (const doc of state.documents) {
        try {
          await propertyApi.uploadDocument(id, doc.file, doc.docType, doc.label)
        } catch {
          // documents are optional — never block a saved edit on one
        }
      }

      const shortfall = state.images.length - uploaded
      const problems: string[] = []
      if (shortfall > 0) problems.push(`${shortfall} photo${shortfall === 1 ? '' : 's'}`)
      if (videoFailed) problems.push('the video')

      toast.success(
        problems.length
          ? `Listing saved, but ${problems.join(' and ')} could not be uploaded — try again from this page.`
          : 'Listing updated. Changes go live after a quick review.',
        { duration: 6000 },
      )
      router.push('/dashboard')
    } catch (e: unknown) {
      toast.error(extractError(e) ?? 'Could not save the listing. Please try again.')
    } finally {
      setSubmitting(false)
      setSubmitLabel('Save changes')
    }
  }

  // ── Render ────────────────────────────────────────────────
  if (!_hasHydrated || fetching) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
          <div className="h-8 w-48 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-4 w-72 rounded bg-slate-100 animate-pulse" />
          <div className="h-14 rounded-2xl bg-slate-100 animate-pulse mt-8" />
          <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      </div>
    )
  }
  if (!isLoggedIn) return null

  const selectedLocality = localities.find(l => l.id === state.localityId) ?? null
  const isLast = step === TOTAL_STEPS
  const statusConf = property ? (STATUS_LABELS[property.status] ?? STATUS_LABELS.DRAFT) : null
  const cover = savedImages.find(i => i.isPrimary) ?? savedImages[0] ?? null

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      {/* Brand header — same bar as posting, retitled */}
      <div className="bg-brand-600">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <button type="button" onClick={goBack} aria-label="Back" className="text-white">
            <ArrowLeft size={22} />
          </button>
          <div className="text-center min-w-0">
            <p className="text-base font-bold text-white leading-5">Edit Listing</p>
            <p className="text-[11px] text-white/70 mt-px truncate">
              Step {step} of {TOTAL_STEPS} · {STEP_TITLES[step]}
            </p>
          </div>
          <button type="button" onClick={() => setLeaveOpen(true)} aria-label="Close" className="text-white">
            <X size={22} />
          </button>
        </div>
      </div>
      <div className="h-[3px] bg-slate-200">
        <div className="h-full bg-accent-400 transition-all" style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
      </div>

      {/* Step rail — desktop only. Every step is reachable here: unlike posting,
          the listing is already complete, so there is no forward step the
          seller has not "earned" yet. */}
      <nav className="hidden md:block bg-white border-b border-slate-100">
        <ol className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-1">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map(n => (
            <li key={n} className="flex-1 min-w-0">
              <button type="button" onClick={() => jumpTo(n)} className="w-full text-left group">
                <span className={cn('block h-1 rounded-full transition-colors',
                  n < step ? 'bg-brand-600' : n === step ? 'bg-accent-400' : 'bg-slate-200')} />
                <span className={cn('block text-[11px] mt-1.5 truncate',
                  n === step ? 'text-brand-600 font-bold' : 'text-slate-500 font-medium group-hover:text-brand-600')}>
                  {STEP_TITLES[n]}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <main className="max-w-3xl mx-auto px-4 py-6">
        {/* What is being edited, and what saving costs */}
        <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
          <p className="text-sm text-slate-500 truncate max-w-sm">
            {property?.title}
            {property?.referenceCode && <span className="text-slate-400"> · {property.referenceCode}</span>}
          </p>
          {statusConf && (
            <span className={`text-xs font-medium px-3 py-1 rounded-full border ${statusConf.cls}`}>
              {statusConf.label}
            </span>
          )}
        </div>
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5 text-sm text-amber-800">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>Saving changes re-submits your listing for admin review before it goes live again.</span>
        </div>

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
            {step === 6 && (
              <StepPhotos
                state={state} set={set}
                existingImages={savedImages}
                onDeleteExistingImage={deleteSavedImage}
                onMakeExistingCover={makeSavedCover}
                existingVideoUrl={savedVideoUrl}
                onDeleteExistingVideo={deleteSavedVideo}
              />
            )}
            {step === 7 && (
              <StepDocuments
                state={state} set={set}
                existingDocuments={savedDocuments}
                onDeleteExistingDocument={deleteSavedDocument}
              />
            )}
            {step === 8 && (
              <StepPreview
                state={state} set={set} locality={selectedLocality} onJumpToStep={jumpTo}
                saved={{
                  coverUrl: cover?.url ?? null,
                  imageCount: savedImages.length,
                  hasVideo: !!savedVideoUrl,
                  documentCount: savedDocuments.length,
                }}
              />
            )}
          </PostFormProvider>
        </div>
      </main>

      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-card">
        <div className="max-w-3xl mx-auto px-4 pt-3.5 pb-4 flex gap-2.5">
          {step > 1 && (
            <button type="button" onClick={goBack} disabled={submitting}
              className="px-7 rounded-xl border border-slate-200 bg-white text-[13px] font-bold text-slate-500 disabled:opacity-60">
              Back
            </button>
          )}
          {/* Saving is reachable from any step — an edit is usually one field,
              and walking eight screens to change a price is not an edit flow. */}
          {!isLast && (
            <button type="button" onClick={save} disabled={submitting}
              className="px-5 rounded-xl border border-brand-600 bg-white text-[13px] font-bold text-brand-600 disabled:opacity-60">
              Save
            </button>
          )}
          <button type="button" onClick={isLast ? save : goNext} disabled={submitting}
            className={cn(
              'flex-1 rounded-xl py-4 text-[13px] font-bold tracking-wide transition-colors disabled:opacity-90',
              isLast ? 'bg-brand-600 hover:bg-brand-800 text-white' : 'bg-accent-400 hover:bg-accent-600 text-white',
            )}>
            {submitting ? submitLabel : isLast ? 'Save changes' : 'Continue'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={leaveOpen}
        tone="danger"
        title="Leave without saving?"
        message="Any edits you have made on this page will be lost. Photos, videos and documents you removed are already gone."
        confirmLabel="Leave"
        cancelLabel="Keep editing"
        onConfirm={() => { setLeaveOpen(false); router.push('/dashboard') }}
        onClose={() => setLeaveOpen(false)}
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
