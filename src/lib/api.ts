import axios from 'axios'
import { useAuthStore } from '@/store/authStore'
import type { Amenity, AuthResponse, Me, UpdateMeRequest, PropertyImage, LoginRequest, RegisterRequest, PropertyCard, PropertyDetail, SearchParams, Page, City, Locality, InquiryRequest, DocumentDownload, SiteVisitBooking, BookSiteVisitRequest } from '@/types'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
})

// Attach JWT to every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = useAuthStore.getState().accessToken
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refreshToken = useAuthStore.getState().refreshToken
        if (!refreshToken) throw new Error('no refresh token')
        const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api'
        const { data } = await axios.post(`${base}/auth/refresh-token`, { refreshToken })
        useAuthStore.getState().setTokens(data.accessToken, data.refreshToken)
        original.headers.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        useAuthStore.getState().logout()
        if (typeof window !== 'undefined') window.location.href = '/auth/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api

// ── Auth ────────────────────────────────────────────────────
export const authApi = {
  login:          (data: LoginRequest)           => api.post<AuthResponse>('/auth/login', data),
  register:       (data: RegisterRequest)        => api.post<AuthResponse>('/auth/register', data),
  verifyOtp:      (email: string, otp: string)   => api.post('/auth/verify-otp', { email, otp }),
  forgotPassword: (email: string)                => api.post('/auth/forgot-password', { email }),
  resetPassword:  (email: string, otp: string, newPassword: string) => api.post('/auth/reset-password', { email, otp, newPassword }),
}

// ── Properties ──────────────────────────────────────────────
export const propertyApi = {
  // indexes:null → arrays serialize as repeated keys (listingTypes=A&listingTypes=B),
  // which is what Spring binds to a List<Enum> on PropertySearchRequest.
  search:      (params: SearchParams)              => api.get<Page<PropertyCard>>('/properties', { params, paramsSerializer: { indexes: null } }),
  getById:     (id: string)                        => api.get<PropertyDetail>(`/properties/${id}`),
  getMyById:   (id: string)                        => api.get<PropertyDetail>(`/properties/${id}/my`),
  getFeatured: ()                                  => api.get<PropertyCard[]>('/properties/featured'),
  getSimilar:  (id: string)                        => api.get<PropertyCard[]>(`/properties/${id}/similar`),
  myListings:  (page = 0, size = 10)               => api.get<Page<PropertyCard>>('/properties/my-listings', { params: { page, size } }),
  create:      (data: object)                      => api.post<PropertyDetail>('/properties', data),
  update:      (id: string, data: object)          => api.put<PropertyDetail>(`/properties/${id}`, data),
  delete:      (id: string)                        => api.delete(`/properties/${id}`),
  sendInquiry: (propertyId: string, data: InquiryRequest) => api.post(`/properties/${propertyId}/inquiries`, data),
  uploadImage: (id: string, file: File, setPrimary = false) => {
    const form = new FormData()
    form.append('file', file)
    form.append('setPrimary', String(setPrimary))
    return api.post(`/properties/${id}/images`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  deleteImage: (propertyId: string, imageId: string) => api.delete(`/properties/${propertyId}/images/${imageId}`),
  /** Promote an image already on the listing to cover (regression #90). */
  setPrimaryImage: (propertyId: string, imageId: string) =>
    api.patch<PropertyImage>(`/properties/${propertyId}/images/${imageId}/primary`),
  uploadVideo: (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    // A 50 MB walkthrough on a domestic uplink outlives the default timeout.
    return api.post<{ videoUrl: string }>(`/properties/${id}/video`, form, {
      headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180_000,
    })
  },
  deleteVideo: (id: string) => api.delete(`/properties/${id}/video`),
  // docType/label ride as query params, not form fields — that is what the
  // controller binds (@RequestParam), and the mobile client sends them the same way.
  uploadDocument: (
    id: string,
    file: File,
    docType: 'FMB_SKETCH' | 'EC' | 'PATTA' | 'APPROVAL_LETTER' | 'OTHER',
    label?: string,
  ) => {
    const form = new FormData()
    form.append('file', file)
    const qs = new URLSearchParams({ docType })
    if (label) qs.append('label', label)
    return api.post(`/properties/${id}/documents?${qs.toString()}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  deleteDocument: (id: string, documentId: string) => api.delete(`/properties/${id}/documents/${documentId}`),
}

// ── Account self-service ────────────────────────────────────
export const usersApi = {
  me:       ()                      => api.get<Me>('/users/me'),
  updateMe: (data: UpdateMeRequest) => api.patch<Me>('/users/me', data),
}

// ── Search support ──────────────────────────────────────────
export const searchApi = {
  cities:       ()               => api.get<City[]>('/search/cities'),
  localities:   (cityId: string) => api.get<Locality[]>('/search/localities', { params: { cityId } }),
  autocomplete: (q: string)      => api.get<Locality[]>('/search/autocomplete', { params: { q } }),
  amenities:    ()               => api.get<Amenity[]>('/search/amenities'),
}

// ── Favorites (saved properties) ────────────────────────────
export const favoritesApi = {
  save:     (id: string)          => api.post<{ saved: boolean; alreadySaved: boolean }>(`/favorites/${id}`),
  unsave:   (id: string)          => api.delete<{ saved: boolean; wasSaved: boolean }>(`/favorites/${id}`),
  check:    (id: string)          => api.get<{ saved: boolean }>(`/favorites/${id}`),
  listMine: (page = 0, size = 20) => api.get<Page<PropertyCard>>('/favorites', { params: { page, size } }),
}

// ── Site visit bookings ─────────────────────────────────────
export const bookingsApi = {
  book:         (propertyId: string, data: BookSiteVisitRequest) => api.post<SiteVisitBooking>(`/properties/${propertyId}/site-visits`, data),
  listMine:     (page = 0, size = 20) => api.get<Page<SiteVisitBooking>>('/site-visits', { params: { page, size } }),
  listIncoming: (page = 0, size = 20) => api.get<Page<SiteVisitBooking>>('/site-visits/incoming', { params: { page, size } }),
  cancel:       (id: string, reason?: string) => api.patch<SiteVisitBooking>(`/site-visits/${id}/cancel`, { reason }),
}

// ── Admin ───────────────────────────────────────────────────
export const adminApi = {
  getPending:     (page = 0)               => api.get('/admin/listings/pending', { params: { page } }),
  getListing:     (id: string)             => api.get<PropertyDetail>(`/admin/listings/${id}`),
  getDocumentDownloadUrl: (propertyId: string, documentId: string) =>
    api.get<DocumentDownload>(`/admin/listings/${propertyId}/documents/${documentId}/download`),
  getAllListings:  (status?: string, page = 0, q?: string) => api.get('/admin/listings/all', { params: { status, page, ...(q ? { q } : {}) } }),
  approve:        (id: string)             => api.put(`/admin/listings/${id}/approve`),
  reject:         (id: string, reason: string) => api.put(`/admin/listings/${id}/reject`, { rejectionReason: reason }),
  toggleFeatured: (id: string)             => api.put(`/admin/listings/${id}/feature`),
  getUsers:       (page = 0, role?: string, q?: string) => api.get('/admin/users', { params: { page, ...(role ? { role } : {}), ...(q ? { q } : {}) } }),
  banUser:        (id: string, ban: boolean) => api.put(`/admin/users/${id}/ban`, null, { params: { ban } }),
  getOverview:    ()                       => api.get('/admin/analytics/overview'),
}
