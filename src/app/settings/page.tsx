'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { KeyRound, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { usersApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import TextField from '@/components/ui/TextField'
import Toggle from '@/components/ui/Toggle'
import SectionHeading from '@/components/property/SectionHeading'
import type { Me } from '@/types'

/**
 * Account settings — the web twin of `realestate-mobile/app/settings.tsx`.
 *
 * Scope is the server's, not the design's: `PATCH /users/me` writes exactly
 * three things (name, phone, the inquiry-email preference). Email is the login
 * identifier and changing it needs a re-verification flow that does not exist;
 * the password already has one, so it links out rather than being duplicated.
 * Anything else on this page would be a control that cannot save.
 */
const schema = z.object({
  name: z.string().trim().min(1, 'Your name cannot be empty').max(150, 'Name is too long'),
  // Blank clears it. The pattern matches the server's @Pattern and AuthService's
  // phone-vs-email rule, so a number that fails here could never sign in anyway.
  phone: z.string().trim().regex(/^$|^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
})
type FormData = z.infer<typeof schema>

export default function SettingsPage() {
  const router = useRouter()
  const { isLoggedIn, _hasHydrated, updateUser } = useAuthStore()

  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [notify, setNotify] = useState(true)
  const [saving, setSaving] = useState(false)

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', phone: '' },
  })

  useEffect(() => {
    if (_hasHydrated && !isLoggedIn) router.push('/auth/login')
  }, [_hasHydrated, isLoggedIn, router])

  useEffect(() => {
    if (!_hasHydrated || !isLoggedIn) return
    let alive = true
    usersApi.me()
      .then(r => {
        if (!alive) return
        setMe(r.data)
        setNotify(r.data.notifyEmailInquiries)
        reset({ name: r.data.name, phone: r.data.phone ?? '' })
      })
      .catch(() => { if (alive) toast.error('Could not load your settings') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [_hasHydrated, isLoggedIn, reset])

  // useWatch, not watch(): the React Compiler cannot see through RHF's watch()
  // and bails out of optimising the whole component — the same reason
  // post-property/page.tsx uses it.
  const values = useWatch({ control })
  /** Nothing edited means nothing to send — and no reason to enable Save. */
  const dirty = me != null && (
    values.name?.trim() !== me.name ||
    values.phone?.trim() !== (me.phone ?? '') ||
    notify !== me.notifyEmailInquiries
  )

  async function onSubmit(data: FormData) {
    if (!me) return
    setSaving(true)
    try {
      // Only what actually changed. A PATCH that resends everything is how a
      // field gets clobbered by a stale value from another device.
      const { data: updated } = await usersApi.updateMe({
        ...(data.name.trim() !== me.name && { name: data.name.trim() }),
        ...(data.phone.trim() !== (me.phone ?? '') && { phone: data.phone.trim() }),
        ...(notify !== me.notifyEmailInquiries && { notifyEmailInquiries: notify }),
      })
      setMe(updated)
      setNotify(updated.notifyEmailInquiries)
      reset({ name: updated.name, phone: updated.phone ?? '' })
      // Keep the cached session user in step so the navbar name updates too.
      updateUser({ name: updated.name, phone: updated.phone })
      toast.success('Settings saved')
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg || 'Could not save your settings. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!_hasHydrated || loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-2xl mx-auto px-4 py-10 space-y-4">
          <div className="h-8 w-40 rounded-xl bg-white animate-pulse" />
          <div className="h-4 w-64 rounded bg-white animate-pulse" />
          <div className="h-56 rounded-2xl bg-white animate-pulse mt-8" />
          <div className="h-40 rounded-2xl bg-white animate-pulse" />
        </div>
      </div>
    )
  }
  if (!isLoggedIn) return null

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="text-slate-500 text-sm mt-1">
            {me?.memberSince
              ? `Member since ${new Date(me.memberSince).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`
              : 'Your account'}
          </p>
          <div className="w-8 h-[3px] rounded bg-accent-400 mt-3" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <Card className="p-6">
            <SectionHeading icon={UserRound}>Profile</SectionHeading>

            <label className="block text-[13px] font-semibold text-slate-900 mb-2">Full name</label>
            <TextField {...register('name')} placeholder="Your name" maxLength={150} />
            {errors.name && <p className="text-xs text-red-600 mt-1.5">{errors.name.message}</p>}

            <label className="block text-[13px] font-semibold text-slate-900 mt-4 mb-2">Mobile number</label>
            <TextField {...register('phone')} inputMode="numeric" placeholder="10-digit mobile" maxLength={10} />
            {errors.phone && <p className="text-xs text-red-600 mt-1.5">{errors.phone.message}</p>}
            <p className="text-xs text-slate-400 mt-2">
              Optional and unverified — buyers only see it on listings you post. Leave it blank to remove it.
            </p>
          </Card>

          <Card className="p-6">
            <SectionHeading icon={ShieldCheck}>Account</SectionHeading>

            <div className="flex items-center gap-2.5">
              <Mail size={18} className="text-brand-600 shrink-0" />
              <span className="text-[13px] font-medium text-slate-900">Email</span>
              <span className="flex-1 text-right text-[13px] text-slate-500 truncate">{me?.email}</span>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Your email is how you sign in, so it cannot be changed here. Contact support if you need it moved.
            </p>

            <hr className="my-4 border-slate-100" />

            <div className="flex items-center gap-2.5">
              <UserRound size={18} className="text-brand-600 shrink-0" />
              <span className="text-[13px] font-medium text-slate-900">Account type</span>
              <span className="flex-1 text-right text-[13px] text-slate-500">{me?.role}</span>
            </div>

            <hr className="my-4 border-slate-100" />

            {/* Reuses the existing OTP reset flow rather than adding a second
                password path: one code to keep correct, and the address is
                prefilled because the user is already signed in. */}
            <Link href={`/auth/forgot-password?email=${encodeURIComponent(me?.email ?? '')}`}
              className="flex items-center gap-2.5 group">
              <KeyRound size={18} className="text-brand-600 shrink-0" />
              <span className="text-[13px] font-medium text-slate-900 group-hover:text-brand-600">
                Change password
              </span>
              <span className="flex-1 text-right text-[13px] text-slate-400 group-hover:text-brand-600">→</span>
            </Link>
          </Card>

          <Card className="p-6">
            <SectionHeading icon={Mail}>Notifications</SectionHeading>

            <Toggle
              label="Inquiry emails"
              hint="Email me when someone enquires about one of my listings."
              checked={notify}
              onChange={setNotify}
            />
            <p className="text-xs text-slate-400 mt-3">
              Sign-in codes and password-reset emails are always sent — they keep your account secure.
            </p>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={!dirty || saving} size="lg">
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
