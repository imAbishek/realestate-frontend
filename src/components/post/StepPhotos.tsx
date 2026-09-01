'use client'
import { useRef, useState } from 'react'
import { Images, Plus, Trash2, Video, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { FieldError, SectionLabel, StepHeading, fieldAttr, useFieldError } from './fields'
import { cn } from '@/lib/utils'
import {
  MAX_IMAGES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS,
  type WizardImage, type WizardState,
} from '@/lib/postWizard'
import type { PropertyImage } from '@/types'

/** Backend rejects anything larger (StorageService MAX_FILE_SIZE). */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

type Setter = <K extends keyof WizardState>(k: K, v: WizardState[K]) => void

/**
 * Step 6 — photos and the optional walkthrough video.
 *
 * The first image is the cover, and a seller can promote any thumbnail to it —
 * previously the cover was whatever they happened to select first, which is
 * almost never the best shot.
 *
 * One video per listing, capped at 50 MB / 90 s to match the backend. Both caps
 * are checked here because the browser hands us the size and (via a throwaway
 * <video>) the duration, and a failed 50 MB upload at submit time is the worst
 * possible place to find out.
 *
 * Object URLs are created here and revoked when the photo is removed; the shell
 * revokes whatever survives when the wizard unmounts.
 *
 * On the edit flow the listing already has photos and a video on the server.
 * They arrive through `existing*` and are deleted through their own callbacks —
 * they can never become WizardImages, because a File cannot be rebuilt from a URL.
 */
export default function StepPhotos({
  state, set, existingImages = [], onDeleteExistingImage, onMakeExistingCover,
  existingVideoUrl, onDeleteExistingVideo,
}: {
  state: WizardState
  set: Setter
  existingImages?: PropertyImage[]
  onDeleteExistingImage?: (imageId: string) => void
  /** Promote a saved photo to cover — PATCH .../images/{id}/primary (regression #90). */
  onMakeExistingCover?: (imageId: string) => void
  existingVideoUrl?: string | null
  onDeleteExistingVideo?: () => void
}) {
  const error = useFieldError('images')
  const savedCount = existingImages.length
  const remaining = MAX_IMAGES - savedCount - state.images.length
  // "Empty" means the listing would go live with no photo at all — a saved one counts.
  const empty = savedCount + state.images.length === 0
  const photoInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const addFiles = (files: FileList | File[]) => {
    const picked = Array.from(files).filter(f => f.type.startsWith('image/'))
    if (!picked.length) return
    if (remaining <= 0) {
      toast.error(`You can add up to ${MAX_IMAGES} photos.`)
      return
    }
    const next = [...state.images]
    let skipped = 0
    for (const file of picked) {
      if (savedCount + next.length >= MAX_IMAGES) break
      // Dropped here rather than at submit: the upload loop swallows failures
      // one by one, so an oversized photo would silently never reach the listing.
      if (file.size > MAX_IMAGE_BYTES) { skipped++; continue }
      next.push({ file, name: file.name, previewUrl: URL.createObjectURL(file) })
    }
    set('images', next)
    if (skipped > 0) {
      toast.error(`${skipped} photo${skipped === 1 ? ' was' : 's were'} over 10 MB and could not be added.`)
    }
  }

  const remove = (idx: number) => {
    URL.revokeObjectURL(state.images[idx].previewUrl)
    set('images', state.images.filter((_, i) => i !== idx))
  }

  const makeCover = (idx: number) => {
    if (idx === 0) return
    const next: WizardImage[] = [...state.images]
    const [chosen] = next.splice(idx, 1)
    set('images', [chosen, ...next])
  }

  const pickVideo = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_VIDEO_BYTES) {
      toast.error('Videos must be under 50 MB. A shorter clip or a lower recording quality will fit.')
      return
    }
    const durationMs = await readDuration(file)
    if (durationMs != null && durationMs / 1000 > MAX_VIDEO_SECONDS + 1) {
      toast.error(`Walkthroughs must be ${MAX_VIDEO_SECONDS} seconds or shorter. Trim it and try again.`)
      return
    }
    set('video', { file, name: file.name, durationMs })
  }

  return (
    <div>
      <StepHeading title="Photos & video" subtitle="Listings with 6+ photos get far more enquiries." />

      <input ref={photoInput} type="file" accept="image/*" multiple hidden
        onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
      <input ref={videoInput} type="file" accept="video/*" hidden
        onChange={e => { void pickVideo(e.target.files?.[0]); e.target.value = '' }} />

      <div className="flex items-center justify-between mb-2.5" {...fieldAttr('images')}>
        <span className={cn('text-[13px] font-semibold', error ? 'text-red-600' : 'text-slate-900')}>
          Photos (max {MAX_IMAGES}) *
        </span>
        <span className="text-xs text-slate-400">{savedCount + state.images.length}/{MAX_IMAGES}</span>
      </div>

      {/* Empty state is a full-width drop zone, not a lone small square: one
          tile on an otherwise blank step reads as a broken layout rather than
          an invitation. */}
      {empty ? (
        <button
          type="button"
          onClick={() => photoInput.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) }}
          className={cn(
            'w-full flex flex-col items-center justify-center gap-1.5 py-10 rounded-2xl border border-dashed transition-colors',
            error ? 'border-red-400 bg-red-50'
                  : dragOver ? 'border-brand-400 bg-brand-50' : 'border-slate-300 bg-white hover:border-brand-300',
          )}>
          <Images size={30} className={error ? 'text-red-500' : 'text-brand-600'} />
          <span className="text-sm font-bold text-slate-900 mt-1">Add photos</span>
          <span className="text-xs text-slate-400">JPG or PNG, up to 10 MB each — drag them here</span>
        </button>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {existingImages.map(img => (
            <div key={img.id} className="relative aspect-square rounded-xl overflow-hidden bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="w-full h-full object-cover" />
              {img.isPrimary ? (
                <span className="absolute left-1 bottom-1 bg-brand-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">Cover</span>
              ) : onMakeExistingCover ? (
                <button type="button" onClick={() => onMakeExistingCover(img.id)}
                  className="absolute left-1 bottom-1 bg-slate-900/65 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded hover:bg-slate-900">
                  Set cover
                </button>
              ) : null}
              {onDeleteExistingImage && (
                <button type="button" onClick={() => onDeleteExistingImage(img.id)} aria-label="Remove saved photo"
                  className="absolute right-1 top-1 p-1 grid place-items-center rounded-full bg-slate-900/70 text-white">
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
          {state.images.map((img, idx) => (
            <div key={img.previewUrl} className="relative aspect-square rounded-xl overflow-hidden bg-slate-100 group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.previewUrl} alt="" className="w-full h-full object-cover" />
              {idx === 0 && savedCount === 0 ? (
                <span className="absolute left-1 bottom-1 bg-brand-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">Cover</span>
              ) : savedCount > 0 ? null : (
                <button type="button" onClick={() => makeCover(idx)}
                  className="absolute left-1 bottom-1 bg-slate-900/65 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded hover:bg-slate-900">
                  Set cover
                </button>
              )}
              <button type="button" onClick={() => remove(idx)} aria-label="Remove photo"
                className="absolute right-1 top-1 w-5.5 h-5.5 p-1 grid place-items-center rounded-full bg-slate-900/70 text-white">
                <X size={12} />
              </button>
            </div>
          ))}
          {remaining > 0 && (
            <button type="button" onClick={() => photoInput.current?.click()}
              className="aspect-square flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white hover:border-brand-300">
              <Plus size={24} className="text-brand-600" />
              <span className="text-[11px] font-medium text-slate-500">Add more</span>
            </button>
          )}
        </div>
      )}

      {error ? <FieldError message={error} /> : (
        <p className="text-xs text-slate-400 mt-3">
          {empty
            ? 'At least one photo is required. The first one becomes your cover.'
            : savedCount > 0
              ? 'Click “Set cover” on any photo to make it the one buyers see first. New photos are added after the ones already on the listing.'
              : 'Click “Set cover” on any photo to make it the one buyers see first.'}
        </p>
      )}

      <div className="mt-6 pt-5 border-t border-slate-100">
        <SectionLabel hint={`Optional. One walkthrough, up to ${MAX_VIDEO_SECONDS} seconds.`}>Video</SectionLabel>

        {existingVideoUrl && !state.video ? (
          <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white">
            <span className="w-9 h-9 shrink-0 rounded-full bg-brand-600 grid place-items-center">
              <Video size={18} className="text-white" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] font-bold text-slate-900">Walkthrough on this listing</span>
              <span className="block text-xs text-slate-500 mt-0.5">Already uploaded — remove it to replace.</span>
            </span>
            {onDeleteExistingVideo && (
              <button type="button" onClick={onDeleteExistingVideo} aria-label="Remove saved video">
                <Trash2 size={18} className="text-red-600" />
              </button>
            )}
          </div>
        ) : state.video ? (
          <div className="flex items-center gap-3 p-3 rounded-xl border border-green-500 bg-green-50">
            <span className="w-9 h-9 shrink-0 rounded-full bg-brand-600 grid place-items-center">
              <Video size={18} className="text-white" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] font-bold text-slate-900 truncate">{state.video.name}</span>
              <span className="block text-xs text-slate-500 mt-0.5">
                {state.video.durationMs != null
                  ? `${Math.round(state.video.durationMs / 1000)}s walkthrough`
                  : 'Walkthrough attached'}
              </span>
            </span>
            <button type="button" onClick={() => set('video', null)} aria-label="Remove video">
              <Trash2 size={18} className="text-red-600" />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => videoInput.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl border border-dashed border-slate-300 bg-white hover:border-brand-300">
            <Video size={20} className="text-brand-600" />
            <span className="text-[13px] font-bold text-brand-600">Add video</span>
          </button>
        )}
        <p className="text-xs text-slate-400 mt-3">
          A slow walk from the gate to the back of the property beats any photo set — and it is what
          buyers watch first.
        </p>
      </div>
    </div>
  )
}

/** Duration in ms via a throwaway <video>, or null if the browser can't tell. */
function readDuration(file: File): Promise<number | null> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file)
    const el = document.createElement('video')
    el.preload = 'metadata'
    const done = (v: number | null) => { URL.revokeObjectURL(url); resolve(v) }
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration * 1000 : null)
    el.onerror = () => done(null)
    el.src = url
  })
}
