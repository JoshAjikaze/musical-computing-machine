/**
 * vibeApi — RTK Query API
 * All endpoints derived from the official VibeGarage OpenAPI 3.1 spec.
 *
 * Key spec facts:
 *  - POST /auth/login        → TokenResponse { access_token, token_type }
 *  - POST /auth/signup       → UserResponse  { id, email, username, is_verified_artist, role }
 *  - POST /auth/verify-email → query params ?email=&code= (NO body)
 *  - POST /auth/reset-password → body: { token, new_password }
 *  - PATCH /account/update-profile → query params ?display_name=&bio=
 *  - PUT /account/change-password  → query params ?current_pw=&new_pw=
 *  - GET /artist/stats  → ArtistStatsOut { total_tracks, total_plays, total_likes, top_track }
 *  - Track upload multipart: title (str), audio (file), cover? (file), price?, is_for_sale?
 *  - Admin users:  GET /admin/users → UserResponse[]
 *  - Admin logs:   GET /admin/logs?limit=&offset= → AuditLogResponse[]
 *  - Admin payouts: GET /admin/payouts/pending → PayoutResponse[]
 */
import {
  createApi,
  fetchBaseQuery,
  type FetchBaseQueryError,
  type BaseQueryFn,
  type FetchArgs,
} from '@reduxjs/toolkit/query/react'
import type { RootState } from '../index'
import { sessionExpired } from '../slices/authSlice'
import { assetUrl, slugifyArtistName } from '@/lib/utils'

// ─────────────────────────────────────────────────────────
// Schema types matching the spec exactly
// ─────────────────────────────────────────────────────────

export interface TokenResponse {
  access_token: string
  token_type: string
}

export interface DashboardResponse {
  artist_name: any
  verification_status: string
  stats: Stats
  premium_access: boolean
  message: string
}

export interface Stats {
  total_tracks: number
  total_followers: number
}


export interface UserResponse {
  id: string
  email: string
  username: string | null
  is_verified_artist: boolean
  role: string  // "LISTENER" | "ARTIST" | "ADMIN"
  stage_name?: string | null
  display_name?: string | null
  full_name?: string | null
  avatar_url?: string | null
}

export interface ArtistStatsOut {
  total_tracks: number
  total_plays: number
  total_likes: number
  top_track: Record<string, unknown> | null
}

export interface TrackOut {
  id: string
  title: string
  artist: string
  artist_id: string
  album: string
  album_id: string | null
  duration: number
  audio_path: string
  cover_path: string | null
  genre: string
  price: number
  is_for_sale: boolean
  plays: number
  likes: number
  releaseDate: string
  isLiked: boolean
}

export interface AlbumDraftTrackOut {
  id?: string
  title?: string
  album_id?: string | null
  genre?: string
  price?: string | number | null
  audio_file?: string | null
  cover_path?: string | null
}

export interface ArtistProfileOut {
  id: string
  username: string
  stage_name?: string | null
  avatar: string | null
  is_verified: boolean
  bio?: string | null
  joined_date?: string
  stats: {
    total_streams: number
    track_count: number
  }
  tracks: {
    id: string
    title: string
    cover_art: string | null
    duration: number
    plays?: number | null
  }[]
}

export interface PublicTrackOut {
  id: string
  title: string
  plays: number
  likes: number
  artist_name: string
  price: number
  is_for_sale: boolean
}

export interface AuditLogResponse {
  id: string
  admin_id: string
  action: string
  target_id: string
  details: unknown | null
  created_at: string
}

export interface PayoutResponse {
  id: string
  amount: number
  currency: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED'
  created_at: string
}

export interface ArtistPaymentSettingsCreate {
  preferred_method: 'bank' | 'paypal'
  bank_name?: string | null
  bank_code?: string | null
  account_number?: string | null
  account_name?: string | null
  paypal_email?: string | null
}

export interface ArtistPaymentSettingsResponse extends ArtistPaymentSettingsCreate {
  id: string
  user_id: string
  updated_at: string
}


/**
 * GET /playlists/my-favorites response — the "Liked music" auto-playlist
 * shown in the listener sidebar. Sample response had `tracks: []`, so the
 * item shape inside isn't confirmed; assuming TrackOut since that's what
 * every other track-bearing endpoint in this file returns.
 */
export interface MyFavoritesOut {
  name: string
  cover_image: string
  tracks: TrackOut[]
}

export interface NEW_RELEASES {
  id: string
  cover_path: string
  likes: number
  album_id: any
  price: number
  title: string
  audio_path: string
  plays: number
  artist_id: string
  is_for_sale: boolean
  username: string | null      // present on new-releases
  artist_name?: string | null  // present on trending singles
  genre?: string
  duration?: number
}


// Track type — used by playerSlice and listener pages
export interface Track {
  id: string
  title: string
  artist: string
  artistId: string
  artistUsername?: string
  album?: string
  albumId?: string
  duration: number
  coverUrl: string
  audioUrl: string
  genre: string
  playCount: number
  likeCount: number
  releaseDate: string
  isLiked?: boolean
  isPremium?: boolean
}

// Internal User shape stored in Redux — superset of UserResponse
export interface User {
  id: string
  email: string
  username: string | null
  displayName: string
  stageName?: string
  avatarUrl?: string
  isPremium: boolean
  role: 'fan' | 'artist' | 'admin'
  is_verified_artist: boolean
  createdAt: string
}

/** Convert backend UserResponse → internal User */
export function normaliseUser(u: UserResponse): User {
  const role = u.role === 'ARTIST' ? 'artist' : u.role === 'ADMIN' ? 'admin' : 'fan'
  // Best display name: stage_name > display_name > full_name > username > email prefix
  const displayName =
    u.stage_name?.trim() ||
    u.display_name?.trim() ||
    u.full_name?.trim() ||
    u.username ||
    u.email.split('@')[0]
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    displayName,
    stageName: u.stage_name ?? undefined,
    isPremium: u.is_verified_artist,
    role,
    is_verified_artist: u.is_verified_artist,
    avatarUrl: u.avatar_url ? assetUrl(u.avatar_url) : undefined,
    createdAt: new Date().toISOString(),
  }
}


/**
 * Map a TrackOut (artist-owned track from the backend) → Track (player-ready shape).
 * Applies assetUrl() to audio_path and cover_path so every consumer gets a full URL.
 */
/**
 * Resolve the best human-readable artist name from a TrackOut.
 * The backend sometimes sends the artist's email address or "Unknown"
 * in the `artist` field. This helper cleans that up.
 */
function resolveArtistName(t: TrackOut, fallback = ""): string {
  const raw = t.artist ?? ""
  // Treat email addresses and "Unknown" (case-insensitive) as absent
  if (!raw || raw.toLowerCase() === "unknown" || raw.includes("@")) {
    return fallback || "Unknown Artist"
  }
  return raw
}

/**
 * Map a TrackOut (artist-owned track from the backend) → Track (player-ready shape).
 * Applies assetUrl() to audio_path and cover_path so every consumer gets a full URL.
 */
export function normaliseTrack(t: TrackOut, artistName = ""): Track {
  return {
    id: t.id,
    title: t.title,
    artist: resolveArtistName(t, artistName),
    artistId: t.artist_id ?? "",
    artistUsername: (t as any).artist_username ?? undefined,
    album: t.album,
    duration: t.duration ?? 0,
    audioUrl: assetUrl(t.audio_path),
    coverUrl: assetUrl(t.cover_path),
    genre: t.genre ?? "",
    playCount: t.plays,
    likeCount: t.likes,
    releaseDate: t.releaseDate ?? "",
    isPremium: t.is_for_sale,
    isLiked: t.isLiked,
  }
}

/**
 * Map a NEW_RELEASES item → Track (player-ready shape).
 */
export function normaliseNewRelease(t: NEW_RELEASES, artistName = ""): Track {
  return {
    id: t.id,
    title: t.title,
    // Priority: caller-supplied name > username (new-releases) > artist_name
    // (trending singles) > blank. Both endpoints share this normaliser but
    // use different field names for the artist's display identity.
    artist: artistName || t.username || t.artist_name || "",
    artistId: t.artist_id,
    artistUsername: t.username ?? undefined,
    duration: t.duration ?? 0,
    audioUrl: assetUrl(t.audio_path),
    coverUrl: assetUrl(t.cover_path),
    genre: t.genre ?? "",
    playCount: t.plays,
    likeCount: t.likes,
    releaseDate: "",
    isPremium: t.is_for_sale,
  }
}

// ─────────────────────────────────────────────────────────
// Global Search (/explore/search) — confirmed response shape:
// { query, results: { tracks: [...], artists: [...], clips: [...] } }
// ─────────────────────────────────────────────────────────

/** Minimal artist identity nested inside a search track hit. Confirmed
 *  fields are `id` and `stage_name` (which can be null) — no `username` has
 *  been observed yet, which matters because artist navigation elsewhere in
 *  the app is username-based, never UUID-based. */
export interface SearchTrackArtist {
  id: string
  username?: string | null
  stage_name?: string | null
}

/** Confirmed track shape from a search hit. Notably thinner than TrackOut/
 *  NEW_RELEASES — no audio_path, cover_path, duration, or genre yet, so a
 *  track card built from this has no artwork and won't actually play until
 *  the backend adds those fields (same class of gap as the artist-profile
 *  track list — see "Known Gaps" in the dev log). */
export interface SearchTrackOut {
  id: string
  title: string
  play_count: number
  like_count: number
  artist: SearchTrackArtist
}

/** NOTE: not yet observed in a live response (both sample searches
 *  returned an empty `artists` array) — modelled after the artist identity
 *  fields used elsewhere (username / stage_name / avatar) until a real hit
 *  is available to confirm against. */
export interface SearchArtistOut {
  id: string
  username?: string | null
  stage_name?: string | null
  avatar?: string | null
  avatar_url?: string | null
  is_verified?: boolean
}

/** NOTE: `clips` has only ever been observed as an empty array — shape
 *  entirely unconfirmed. Not surfaced in the UI yet; revisit once there's a
 *  sample response with actual clip data to model against. */
export type SearchClipOut = Record<string, unknown>

export interface GlobalSearchResponse {
  query: string
  results: {
    tracks: SearchTrackOut[]
    artists: SearchArtistOut[]
    clips: SearchClipOut[]
  }
}

/**
 * Artist shape ArtistTile expects — structurally identical to ArtistTile's
 * own PopularArtist type, so results from here can be passed straight into
 * <ArtistTile artist={...} /> without an extra import or conversion.
 */
export interface NormalisedSearchArtist {
  id: string
  name: string
  avatarUrl: string
  usernameSlug: string
}

function toSearchTrack(t: SearchTrackOut): Track {
  const name = t.artist?.stage_name?.trim() || ''
  return {
    id: t.id,
    title: t.title,
    artist: name || 'Unknown Artist',
    artistId: t.artist?.id ?? '',
    // No username in the confirmed shape yet — best-effort slug from the
    // stage name so "view artist" has something to navigate to; may not
    // resolve until the backend adds a real username field here.
    artistUsername: t.artist?.username?.trim() || (name ? slugifyArtistName(name) : undefined),
    duration: 0,
    audioUrl: '',
    coverUrl: '',
    genre: '',
    playCount: t.play_count ?? 0,
    likeCount: t.like_count ?? 0,
    releaseDate: '',
  }
}

function toSearchArtist(a: SearchArtistOut): NormalisedSearchArtist {
  const name = a.stage_name?.trim() || a.username?.trim() || 'Artist'
  return {
    id: a.id,
    name,
    avatarUrl: assetUrl(a.avatar ?? a.avatar_url ?? null),
    usernameSlug: a.username?.trim() || slugifyArtistName(name),
  }
}

/** Single point of reconciliation for /explore/search results. Reads the
 *  confirmed `{ results: { tracks, artists, clips } }` envelope; still
 *  tolerates a bare array or a top-level {tracks, artists} object (no
 *  `results` wrapper) so a slightly different response doesn't break the
 *  page outright. `clips` is parsed but intentionally not returned yet —
 *  see SearchClipOut NOTE above. */
export function normaliseSearchResults(raw: unknown): { tracks: Track[]; artists: NormalisedSearchArtist[] } {
  if (!raw || typeof raw !== 'object') return { tracks: [], artists: [] }

  const results = 'results' in (raw as any) ? (raw as GlobalSearchResponse).results : (raw as any)

  return {
    tracks: Array.isArray(results?.tracks) ? results.tracks.map(toSearchTrack) : [],
    artists: Array.isArray(results?.artists) ? results.artists.map(toSearchArtist) : [],
  }
}

/**
 * GET /public/artists/all — response shape unconfirmed (no live sample
 * available yet), so this reuses the same defensive approach as the rest
 * of this file: accept a bare array, or an `{ artists: [...] }` /
 * `{ results: [...] }` wrapper, and reconcile via the same artist-identity
 * fields (id / username / stage_name / avatar) used for search results.
 */
export function normaliseArtistList(raw: unknown): NormalisedSearchArtist[] {
  if (!raw) return []
  const list =
    Array.isArray(raw) ? raw :
      Array.isArray((raw as any)?.artists) ? (raw as any).artists :
        Array.isArray((raw as any)?.results) ? (raw as any).results :
          []
  return list.map(toSearchArtist)
}

// Legacy alias kept for pages that import AuthResponse
export interface AuthResponse { user: User; token: string }

// ─────────────────────────────────────────────────────────
// Base query — 401 always logs out (no refresh endpoint in spec)
// ─────────────────────────────────────────────────────────
const rawBase = fetchBaseQuery({
  baseUrl: (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_BASE_URL
    ?? 'https://vibegarage-backend.onrender.com',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return headers
  },
})

const baseQueryWithAuth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> =
  async (args, api, extra) => {
    const result = await rawBase(args, api, extra)
    // Only treat a 401 as an expired *session* if there was a session. Signed-out
    // visitors now browse and play publicly; a 401 for them (or a duplicate
    // 401 after the token was already cleared) must not toast "session expired".
    if (result.error?.status === 401 && (api.getState() as RootState).auth.token) {
      api.dispatch(sessionExpired())
    }
    return result
  }

// ─────────────────────────────────────────────────────────
// API definition
// ─────────────────────────────────────────────────────────
export const vibeApi = createApi({
  reducerPath: 'vibeApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['Track', 'Artist', 'Album', 'Playlist', 'User', 'Dashboard', 'Admin', 'Payout', 'Earnings'],
  endpoints: (b) => ({

    // ── Auth ──────────────────────────────────────────────────────
    /** POST /auth/signup  body: { email, password, username, full_name?, stage_name?, dob, role? } */
    register: b.mutation<UserResponse, {
      email: string; password: string; username: string
      full_name?: string | null; stage_name?: string | null
      dob: string; role?: 'LISTENER' | 'ARTIST'
    }>({ query: (body) => ({ url: '/auth/signup', method: 'POST', body }) }),

    /** POST /auth/login  body: { email, password }  → TokenResponse */
    login: b.mutation<TokenResponse, { email: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),

    /** GET /auth/me → UserResponse */
    getCurrentUser: b.query<UserResponse, void>({
      query: () => '/auth/me', providesTags: ['User'],
    }),

    /** POST /auth/verify-email?email=&code=  (query params, NO body) */
    verifyEmail: b.mutation<unknown, { email: string; code: string }>({
      query: ({ email, code }) => ({
        url: `/auth/verify-email?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`,
        method: 'POST',
      }),
    }),

    /** POST /auth/resend-verification  body: { email } */
    resendVerification: b.mutation<void, { email: string }>({
      query: (body) => ({
        url: "/auth/resend-verification",
        method: "POST",
        body,
      }),
    }),

    /** GET /auth/2fa/setup */
    setup2fa: b.query<unknown, void>({ query: () => '/auth/2fa/setup' }),

    /** POST /auth/2fa/enable?code= */
    enable2fa: b.mutation<unknown, { code: string }>({
      query: ({ code }) => ({ url: `/auth/2fa/enable?code=${encodeURIComponent(code)}`, method: 'POST' }),
    }),

    /** POST /auth/forgot-password  body: { email } */
    forgotPassword: b.mutation<unknown, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),

    /** POST /auth/reset-password  body: { token, new_password } */
    resetPassword: b.mutation<unknown, { token: string; new_password: string }>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),

    // ── Account Management ────────────────────────────────────────
    getAccountOverview: b.query<unknown, void>({ query: () => '/account/me', providesTags: ['User'] }),

    /** PATCH /account/update-profile?display_name=&bio= */
    updateProfile: b.mutation<unknown, { display_name?: string; bio?: string }>({
      query: (p) => {
        const q = new URLSearchParams()
        if (p.display_name) q.set('display_name', p.display_name)
        if (p.bio) q.set('bio', p.bio)
        return { url: `/account/update-profile?${q}`, method: 'PATCH' }
      },
      invalidatesTags: ['User'],
    }),

    /** POST /account/upload-avatar  multipart: { file } */
    uploadAvatar: b.mutation<unknown, FormData>({
      query: (body) => ({ url: '/account/upload-avatar', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),

    /** PUT /account/change-password?current_pw=&new_pw= */
    changePassword: b.mutation<unknown, { current_pw: string; new_pw: string }>({
      query: ({ current_pw, new_pw }) => ({
        url: `/account/change-password?current_pw=${encodeURIComponent(current_pw)}&new_pw=${encodeURIComponent(new_pw)}`,
        method: 'PUT',
      }),
    }),

    deactivateAccount: b.mutation<unknown, void>({
      query: () => ({ url: '/account/deactivate', method: 'PATCH' }),
    }),

    updateSocials: b.mutation<unknown, { instagram?: string; twitter?: string; website?: string }>({
      query: (p) => {
        const q = new URLSearchParams()
        if (p.instagram) q.set('instagram', p.instagram)
        if (p.twitter) q.set('twitter', p.twitter)
        if (p.website) q.set('website', p.website)
        return { url: `/account/socials?${q}`, method: 'PATCH' }
      },
    }),

    updatePreferences: b.mutation<unknown, { language?: string; email_notifications?: boolean }>({
      query: ({ language = 'en', email_notifications = true }) => ({
        url: `/account/preferences?language=${language}&email_notifications=${email_notifications}`,
        method: 'PATCH',
      }),
    }),

    // ── Web Push ───────────────────────────────────────────────────
    // NOTE: these endpoint paths are not in the OpenAPI spec this file was
    // generated from — push notifications are a new capability and the
    // backend needs a matching route before these will work. Adjust the
    // URLs/body shape here once that's confirmed; the frontend subscribe
    // flow (src/lib/push.ts) is backend-agnostic and won't need to change.
    /** POST /notifications/subscribe  body: { endpoint, keys: { p256dh, auth } } */
    subscribePush: b.mutation<unknown, { endpoint: string; keys: { p256dh: string; auth: string } }>({
      query: (body) => ({ url: '/notifications/subscribe', method: 'POST', body }),
    }),
    /** POST /notifications/unsubscribe  body: { endpoint } */
    unsubscribePush: b.mutation<unknown, { endpoint: string }>({
      query: (body) => ({ url: '/notifications/unsubscribe', method: 'POST', body }),
    }),

    upgradeToArtist: b.mutation<unknown, { stage_name: string; bio?: string | null }>({
      query: (body) => ({ url: '/account/upgrade-to-artist', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),

    // ── Artist Management ─────────────────────────────────────────
    getArtistDashboard: b.query<DashboardResponse, void>({ query: () => '/artist/dashboard', providesTags: ['Dashboard'] }),
    getArtistEarnings: b.query<any, void>({ query: () => '/artist/earnings', providesTags: ['Earnings'] }),
    getArtistPremiumDashboard: b.query<unknown, void>({ query: () => '/artist/premium/dashboard', providesTags: ['Dashboard'] }),

    /** POST /artist/upload  multipart: { title, audio, cover?, price?, is_for_sale? } */
    uploadTrackArtist: b.mutation<TrackOut, FormData>({
      query: (body) => ({ url: '/artist/upload', method: 'POST', body }),
      invalidatesTags: ['Track'],
    }),

    /** GET /artist/stats → ArtistStatsOut */
    getArtistStats: b.query<ArtistStatsOut, void>({ query: () => '/artist/stats', providesTags: ['Dashboard'] }),

    getArtistProfile: b.query<ArtistProfileOut, string>({
      query: (username) => ({
        url: `/public/artists/profile/${username}`,
        params: { json_mode: true },
      }),
      providesTags: (_r, _e, username) => [{ type: 'Artist', id: username }, 'Dashboard'],
    }),
    /**
     * GET /public/artists/artist/{username}/follow-status → { isfollowed: boolean }
     * Confirmed — its own path, keyed by username (not artist_id, unlike
     * the toggle below). Read on the artist profile page so the follow
     * button reflects real state and survives a refresh instead of
     * resetting to "not following".
     */
    getFollowStatus: b.query<{ isfollowed: boolean }, string>({
      query: (username) => `/public/artists/artist/${username}/follow-status`,
      providesTags: (_r, _e, username) => [{ type: 'Artist', id: username }],
    }),
    /**
     * POST /public/artists/artist/{artist_id}/follow
     * One toggle endpoint — the same call both follows and unfollows,
     * flipping whatever the current state is server-side. Keyed by
     * artist_id, which is a *different* identifier than getFollowStatus
     * above (username) — so invalidation here can't target a specific
     * tag id the way it usually would; it invalidates the whole 'Artist'
     * tag type instead, which catches getFollowStatus (and getArtistProfile)
     * regardless of which id they were queried with.
     * NOTE: the response body shape for the toggle itself isn't confirmed,
     * so the caller (ArtistProfilePage) re-reads getFollowStatus after a
     * successful call rather than trusting a field on the response.
     */
    followArtist: b.mutation<unknown, string>({
      query: (artistId) => ({ url: `/public/artists/artist/${artistId}/follow`, method: 'POST' }),
      invalidatesTags: ['Artist', 'Dashboard'],
    }),

    /**
     * GET /public/artists/all
     * NOTE: response shape unconfirmed — see normaliseArtistList() for how
     * this defensively handles a bare array vs an {artists:[...]} wrapper.
     */
    getAllArtists: b.query<unknown, void>({
      query: () => '/public/artists/all',
      providesTags: ['Artist'],
    }),

    setPaymentSettings: b.mutation<ArtistPaymentSettingsResponse, ArtistPaymentSettingsCreate>({
      query: (body) => ({ url: '/artist/payment-settings', method: 'POST', body }),
    }),
    getPaymentSettings: b.query<ArtistPaymentSettingsResponse, void>({ query: () => '/artist/payment-settings' }),

    requestPayout: b.mutation<PayoutResponse, { amount: number; currency?: string }>({
      query: (body) => ({ url: '/artist/payouts', method: 'POST', body }),
      invalidatesTags: ['Payout'],
    }),
    getMyPayouts: b.query<PayoutResponse[], void>({ query: () => '/artist/payouts', providesTags: ['Payout'] }),

    // ── Tracks ────────────────────────────────────────────────────
    /** POST /tracks/upload  multipart: { title, audio, cover?, price?, is_for_sale? } */
    uploadTrack: b.mutation<TrackOut, FormData>({ query: (body) => ({ url: '/tracks/upload', method: 'POST', body }), invalidatesTags: ['Track'] }),

    /**
     * POST /tracks/stream/{track_id}
     * Registers a "stream" — called once per playback, when a track
     * crosses the halfway mark (see AudioEngine.tsx). Not tied to a cache
     * tag: it's a fire-and-forget analytics ping, not something whose
     * result the UI reads back.
     */
    recordStream: b.mutation<unknown, string>({ query: (trackId) => ({ url: `/tracks/stream/${trackId}`, method: 'POST' }) }),
    downloadTrack: b.query<unknown, string>({ query: (id) => `/tracks/download/${id}` }),
    getMyTracks: b.query<TrackOut[], void>({ query: () => '/tracks/my', providesTags: ['Track'] }),
    likeTrack: b.mutation<unknown, string>({ query: (id) => ({ url: `/tracks/${id}/like`, method: 'POST' }), invalidatesTags: ['Track'] }),
    getLatestTracks: b.query<PublicTrackOut[], void>({ query: () => '/tracks/public/latest', providesTags: ['Track'] }),
    getTrendingTracks: b.query<PublicTrackOut[], void>({ query: () => '/tracks/public/trending', providesTags: ['Track'] }),
    // NOTE: like subscribePush/unsubscribePush above, this path is not in the
    // existing OpenAPI spec — there's currently no endpoint to fetch a single
    // track's full public details by id (only list endpoints exist:
    // /tracks/public/latest, /tracks/public/trending). /tracks/public/{id}
    // follows that same naming convention and returns the existing TrackOut
    // shape (so the rest of the app's track-rendering code — normaliseTrack,
    // TrackRow, etc. — works unchanged), but needs backend confirmation.
    /** GET /tracks/public/{track_id} */
    getPublicTrack: b.query<TrackOut, string>({ query: (id) => `/tracks/public/${id}`, providesTags: ['Track'] }),

    // ── Albums ────────────────────────────────────────────────────
    /** GET /albums/drafts → in-progress albums for the logged-in artist */
    getAlbumDrafts: b.query<{ id: string; title: string; status: string }[], void>({
      query: () => '/albums/drafts',
      providesTags: ['Album'],
    }),
    getAlbumDraftsTracks: b.query<AlbumDraftTrackOut[], string>({
      query: (albumId) => `/albums/${albumId}/tracks`,
      providesTags: ['Album'],
    }),
    /** POST /albums/create-empty  multipart: { title, description, cover_image, release_date } */
    createAlbum: b.mutation<{ id: string; title: string; status: string }, FormData>({
      query: (body) => ({ url: '/albums/create-empty', method: 'POST', body }),
      invalidatesTags: ['Album'],
    }),
    deleteAlbum: b.mutation<{ id: string; title: string; status: string }, FormData>({
      query: (body) => ({ url: '/albums/${albumId}/delete', method: 'POST', body }),
      invalidatesTags: ['Album'],
    }),
    /** POST /albums/{album_id}/tracks  multipart: { title, genre, price, audio_file } */
    addTrackToAlbum: b.mutation<TrackOut, { albumId: string; body: FormData }>({
      query: ({ albumId, body }) => ({ url: `/albums/${albumId}/tracks`, method: 'POST', body }),
      invalidatesTags: ['Album', 'Track'],
    }),
    /** GET /albums/{album_id} → album details */
    getAlbumById: b.query<{ id: string; title: string; status: string; tracks: TrackOut[] }, string>({
      query: (id) => `/albums/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Album', id }],
    }),
    /** POST /albums/publish/{album_id} */
    publishAlbum: b.mutation<unknown, string>({
      query: (id) => ({ url: `/albums/publish/${id}`, method: 'POST' }),
      invalidatesTags: ['Album'],
    }),
    /** PATCH /albums/{album_id}/draft */
    saveAlbumDraft: b.mutation<unknown, string>({
      query: (id) => ({ url: `/albums/${id}/draft`, method: 'PATCH' }),
      invalidatesTags: ['Album'],
    }),
    bulkUploadAlbum: b.mutation<unknown, FormData>({ query: (body) => ({ url: '/albums/bulk-upload', method: 'POST', body }), invalidatesTags: ['Album'] }),

    // ── Listener Dashboard ────────────────────────────────────────
    getListenerDashboard: b.query<unknown, void>({ query: () => '/listener/dashboard', providesTags: ['User'] }),
    getLikedTracks: b.query<unknown, void>({ query: () => '/listener/liked-tracks', providesTags: ['Track'] }),
    getLikes: b.query<unknown, void>({ query: () => '/listener/likes', providesTags: ['Track'] }),
    getFollowingArtists: b.query<unknown, void>({ query: () => '/listener/following', providesTags: ['Artist'] }),
    getRecentlyPlayed: b.query<unknown, void>({ query: () => '/listener/recently-played' }),
    getListeningHistory: b.query<unknown, void>({ query: () => '/listener/history' }),

    // ── Playlists ─────────────────────────────────────────────────
    // POST /playlists/create  { name: string }
    createPlaylist: b.mutation<unknown, { name: string }>({
      query: ({ name }) => ({ url: '/playlists/create', method: 'POST', body: { name } }),
      invalidatesTags: ['Playlist'],
    }),
    // GET /playlists/me
    getMyPlaylists: b.query<unknown, void>({
      query: () => '/playlists/me',
      providesTags: ['Playlist'],
    }),
    // GET /playlists/my-favorites — "Liked music" in the sidebar. Tagged
    // 'Track' (not 'Playlist') so liking/unliking a track anywhere in the
    // app — which invalidates 'Track' — automatically refetches this too,
    // keeping the sidebar count and the Liked Music page in sync.
    getMyFavorites: b.query<MyFavoritesOut, void>({
      query: () => '/playlists/my-favorites',
      providesTags: ['Track'],
    }),
    // GET /playlists/{playlist_id}
    getPlaylistDetails: b.query<unknown, string>({
      query: (playlist_id) => `/playlists/${playlist_id}`,
      providesTags: (_r, _e, id) => [{ type: 'Playlist', id }],
    }),
    // POST /playlists/{playlist_id}/add/{track_id}
    addTrackToPlaylistApi: b.mutation<unknown, { playlist_id: string; track_id: string }>({
      query: ({ playlist_id, track_id }) => ({
        url: `/playlists/${playlist_id}/add/${track_id}`,
        method: 'POST',
      }),
      invalidatesTags: (_r, _e, { playlist_id }) => [{ type: 'Playlist', id: playlist_id }],
    }),
    // DELETE /playlists/{playlist_id}/remove/{track_id}
    removeTrackFromPlaylistApi: b.mutation<unknown, { playlist_id: string; track_id: string }>({
      query: ({ playlist_id, track_id }) => ({
        url: `/playlists/${playlist_id}/remove/${track_id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_r, _e, { playlist_id }) => [{ type: 'Playlist', id: playlist_id }],
    }),
    // POST /playlists/{playlist_id}/upload-cover  (multipart/form-data, field: file)
    uploadPlaylistCover: b.mutation<unknown, { playlist_id: string; file: FormData }>({
      query: ({ playlist_id, file }) => ({
        url: `/playlists/${playlist_id}/upload-cover`,
        method: 'POST',
        body: file,
      }),
    }),

    // ── Discovery & Trending ──────────────────────────────────────
    getLandingPageData: b.query<unknown, { limit?: number }>({ query: ({ limit = 10 }) => `/trending/landing-page?limit=${limit}` }),
    // Was typed `unknown` — giving it the same shape as getNewReleases below
    // since both live under /discovery/ and are almost certainly served by
    // the same serializer. Flagging this as an assumption, not a confirmed
    // contract: if the real response differs, normaliseNewRelease() (reused
    // for this in CollectionPage) is the one place that needs adjusting.
    getDiscoveryTrending: b.query<NEW_RELEASES[], { limit?: number }>({ query: ({ limit = 10 }) => `/discovery/trending?limit=${limit}`, providesTags: ['Track'] }),
    getNewReleases: b.query<[NEW_RELEASES], { limit?: number }>({ query: ({ limit = 10 }) => `/discovery/new-releases?limit=${limit}`, providesTags: ['Track'] }),
    getGarageFeed: b.query<unknown, { limit?: number }>({ query: ({ limit = 20 }) => `/discovery/feed?limit=${limit}` }),
    getDailyMix: b.query<unknown, void>({ query: () => '/daily-mix/' }),

    // ── Explore & Search ──────────────────────────────────────────
    getPersonalizedFeed: b.query<TrackOut[], void>({ query: () => '/explore/feed', providesTags: ['Track'] }),
    globalSearch: b.query<GlobalSearchResponse, string>({ query: (q) => `/explore/search?q=${encodeURIComponent(q)}` }),
    getRisingStars: b.query<unknown, { limit?: number }>({ query: ({ limit = 10 }) => `/explore/rising-stars?limit=${limit}` }),

    // ── Public Profiles ───────────────────────────────────────────
    getPublicArtistData: b.query<unknown, string>({ query: (u) => `/public/artists/${u}/data`, providesTags: ['Artist'] }),
    getArtistQrCode: b.query<unknown, string>({ query: (u) => `/public/artists/${u}/qrcode` }),

    // ── Lyrics & Clips ────────────────────────────────────────────
    uploadLyrics: b.mutation<unknown, { track_id: string; body: FormData }>({ query: ({ track_id, body }) => ({ url: `/lyrics/upload/${track_id}`, method: 'POST', body }) }),
    getLyrics: b.query<unknown, string>({ query: (id) => `/lyrics/${id}` }),
    uploadClip: b.mutation<unknown, FormData>({ query: (body) => ({ url: '/clips/upload', method: 'POST', body }) }),
    getMyClips: b.query<unknown, void>({ query: () => '/clips/me' }),

    // ── Admin (Super Admin) ───────────────────────────────────────
    getSystemHealth: b.query<unknown, void>({ query: () => '/admin/dashboard/health', providesTags: ['Admin'] }),
    getAdminDashboardSummary: b.query<unknown, void>({ query: () => '/admin/dashboard/summary', providesTags: ['Admin'] }),
    getAdminRecentActivity: b.query<unknown, void>({ query: () => '/admin/dashboard/recent-activity', providesTags: ['Admin'] }),
    getAdminUsers: b.query<UserResponse[], void>({ query: () => '/admin/users', providesTags: ['Admin'] }),

    changeUserRole: b.mutation<unknown, { user_id: string; new_role: string }>({
      query: ({ user_id, new_role }) => ({ url: `/admin/users/${user_id}/role?new_role=${encodeURIComponent(new_role)}`, method: 'PUT' }),
      invalidatesTags: ['Admin'],
    }),
    suspendUser: b.mutation<unknown, string>({ query: (id) => ({ url: `/admin/users/${id}/suspend`, method: 'POST' }), invalidatesTags: ['Admin'] }),
    reactivateUser: b.mutation<unknown, string>({ query: (id) => ({ url: `/admin/users/${id}/reactivate`, method: 'POST' }), invalidatesTags: ['Admin'] }),

    adminDeleteTrack: b.mutation<unknown, string>({ query: (id) => ({ url: `/admin/tracks/${id}`, method: 'DELETE' }), invalidatesTags: ['Admin', 'Track'] }),
    adminListLyrics: b.query<unknown, void>({ query: () => '/admin/lyrics/all', providesTags: ['Admin'] }),
    adminDeleteLyric: b.mutation<unknown, string>({ query: (id) => ({ url: `/admin/lyrics/${id}`, method: 'DELETE' }), invalidatesTags: ['Admin'] }),
    adminListClips: b.query<unknown, void>({ query: () => '/admin/clips/all', providesTags: ['Admin'] }),
    adminDeleteClip: b.mutation<unknown, string>({ query: (id) => ({ url: `/admin/clips/${id}`, method: 'DELETE' }), invalidatesTags: ['Admin'] }),

    adminListPendingPayouts: b.query<PayoutResponse[], void>({ query: () => '/admin/payouts/pending', providesTags: ['Admin', 'Payout'] }),
    adminApprovePayout: b.mutation<unknown, string>({ query: (id) => ({ url: `/admin/payouts/${id}/approve`, method: 'POST' }), invalidatesTags: ['Admin', 'Payout'] }),
    adminRejectPayout: b.mutation<unknown, { id: string; reason: string }>({ query: ({ id, reason }) => ({ url: `/admin/payouts/${id}/reject?reason=${encodeURIComponent(reason)}`, method: 'POST' }), invalidatesTags: ['Admin', 'Payout'] }),

    getAdminStatsSummary: b.query<unknown, void>({ query: () => '/admin/stats/summary', providesTags: ['Admin'] }),
    adminSearchUsers: b.query<unknown, string>({ query: (q) => `/admin/search/users?query=${encodeURIComponent(q)}` }),
    getAdminLogs: b.query<AuditLogResponse[], { limit?: number; offset?: number }>({ query: ({ limit = 100, offset = 0 }) => `/admin/logs?limit=${limit}&offset=${offset}`, providesTags: ['Admin'] }),
    getAdminSettings: b.query<unknown, void>({ query: () => '/admin/settings', providesTags: ['Admin'] }),
    updateAdminSettings: b.mutation<unknown, { maintenance_mode?: boolean | null; disable_signups?: boolean | null; disable_uploads?: boolean | null }>({ query: (body) => ({ url: '/admin/settings', method: 'PATCH', body }), invalidatesTags: ['Admin'] }),

    // Contact form (landing page)
    sendContactMessage: b.mutation<unknown, { fullName: string; email: string; message: string }>({
      query: (body) => ({ url: '/contact', method: 'POST', body }),
    }),
  }),
})

// ─────────────────────────────────────────────────────────
// Auto-generated hooks
// ─────────────────────────────────────────────────────────
export const {
  useRegisterMutation, useLoginMutation, useGetCurrentUserQuery,
  useVerifyEmailMutation, useSetup2faQuery, useEnable2faMutation,
  useForgotPasswordMutation, useResetPasswordMutation,
  useGetAccountOverviewQuery, useUpdateProfileMutation, useUploadAvatarMutation,
  useChangePasswordMutation, useDeactivateAccountMutation,
  useUpdateSocialsMutation, useUpdatePreferencesMutation, useUpgradeToArtistMutation,
  useSubscribePushMutation, useUnsubscribePushMutation,
  useGetArtistEarningsQuery, useGetArtistDashboardQuery, useGetArtistPremiumDashboardQuery,
  useUploadTrackArtistMutation, useGetArtistStatsQuery,
  useGetArtistProfileQuery, useFollowArtistMutation, useGetFollowStatusQuery, useGetAllArtistsQuery,
  useSetPaymentSettingsMutation, useGetPaymentSettingsQuery,
  useRequestPayoutMutation, useGetMyPayoutsQuery,
  useUploadTrackMutation, useRecordStreamMutation, useDownloadTrackQuery,
  useGetMyTracksQuery, useLikeTrackMutation,
  useGetLatestTracksQuery, useGetTrendingTracksQuery, useGetPublicTrackQuery,
  useGetAlbumDraftsQuery,
  useGetAlbumDraftsTracksQuery,
  useCreateAlbumMutation,
  useDeleteAlbumMutation,
  useAddTrackToAlbumMutation,
  useGetAlbumByIdQuery,
  usePublishAlbumMutation,
  useSaveAlbumDraftMutation,
  useBulkUploadAlbumMutation,
  useGetListenerDashboardQuery, useGetLikedTracksQuery, useGetLikesQuery,
  useGetFollowingArtistsQuery, useGetRecentlyPlayedQuery, useGetListeningHistoryQuery,
  useCreatePlaylistMutation, useGetMyPlaylistsQuery, useGetMyFavoritesQuery,
  useGetPlaylistDetailsQuery, useUploadPlaylistCoverMutation,
  useAddTrackToPlaylistApiMutation, useRemoveTrackFromPlaylistApiMutation,
  useGetLandingPageDataQuery, useGetDiscoveryTrendingQuery,
  useGetNewReleasesQuery, useGetGarageFeedQuery, useGetDailyMixQuery,
  useGetPersonalizedFeedQuery, useGlobalSearchQuery, useGetRisingStarsQuery,
  useGetPublicArtistDataQuery, useGetArtistQrCodeQuery,
  useUploadLyricsMutation, useGetLyricsQuery,
  useUploadClipMutation, useGetMyClipsQuery,
  useGetSystemHealthQuery, useGetAdminDashboardSummaryQuery,
  useGetAdminRecentActivityQuery, useGetAdminUsersQuery,
  useChangeUserRoleMutation, useSuspendUserMutation, useReactivateUserMutation,
  useAdminDeleteTrackMutation, useAdminListLyricsQuery, useAdminDeleteLyricMutation,
  useAdminListClipsQuery, useAdminDeleteClipMutation,
  useAdminListPendingPayoutsQuery, useAdminApprovePayoutMutation, useAdminRejectPayoutMutation,
  useGetAdminStatsSummaryQuery, useAdminSearchUsersQuery, useGetAdminLogsQuery,
  useGetAdminSettingsQuery, useUpdateAdminSettingsMutation,
  useSendContactMessageMutation,
  useResendVerificationMutation,
} = vibeApi
