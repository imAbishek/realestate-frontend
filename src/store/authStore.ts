import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { UserInfo } from '@/types'

interface AuthState {
  user: UserInfo | null
  accessToken: string | null
  refreshToken: string | null
  isLoggedIn: boolean
  _hasHydrated: boolean
  setAuth:        (user: UserInfo, access: string, refresh: string) => void
  setTokens:      (access: string, refresh: string) => void
  /** Patch the cached user without touching the tokens — used by /settings. */
  updateUser:     (patch: Partial<UserInfo>) => void
  logout:         () => void
  setHasHydrated: (v: boolean) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null, accessToken: null, refreshToken: null, isLoggedIn: false, _hasHydrated: false,
      setAuth:        (user, accessToken, refreshToken) => set({ user, accessToken, refreshToken, isLoggedIn: true }),
      setTokens:      (accessToken, refreshToken)        => set({ accessToken, refreshToken }),
      updateUser:     (patch)                            => {
        const current = get().user
        if (current) set({ user: { ...current, ...patch } })
      },
      logout:         ()                                 => set({ user: null, accessToken: null, refreshToken: null, isLoggedIn: false }),
      setHasHydrated: (v)                                => set({ _hasHydrated: v }),
    }),
    {
      name: 'propfind-auth',
      onRehydrateStorage: () => (state) => { state?.setHasHydrated(true) },
    }
  )
)
