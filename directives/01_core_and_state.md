# SOP-01 · Core Infrastructure, Auth & Global State
**Owner:** Ilay | **AI Agent Scope:** `src/core/**` only

---

## Mission
You own the application's nervous system: authentication flow, routing, global Zustand stores, and the Axios client. Every other module depends on your work being stable and type-safe.

---

## Allowed Directories
```
src/core/api/          ← Axios client, auth API helpers & interceptors
src/core/auth/         ← Login page, Profile page
src/core/routes/       ← AppRouter, ProtectedRoute, NotFoundPage (react-router-dom v6)
src/core/store/        ← Zustand stores (useAuthStore, useNetworkStore)
```

**FORBIDDEN:** Do not write to `src/features/`, `src/live-session/`, `src/components/`, or `src/types/` without explicit Team Lead approval.

---

## Business Requirements & Data Models

### Role-Based Access Control (RBAC)
- **Strict Role Isolation:** The system must strictly isolate Therapist access from Child access. The Therapist Back-Office is an authenticated professional portal; child interactions take place on a separate runtime interface with no access to back-office management, patient records, or session notes.

### Therapist Profile Data Requirements (Contract 1 — LOCKED)
The `Therapist` interface (`src/types/patient.types.ts`) contains:
- `id: string`
- `email: string`
- `fullName: string`
- `specialty?: string | null` — clinical specialties & therapy methods (e.g., anxiety, ADHD, CBT)
- `licenseNumber?: string | null` — professional license / registration number
- `therapeuticPreferences?: string | null` — guiding therapeutic principles & preferred methods
- `createdAt?: string`, `updatedAt?: string`

---

## Rules

### Authentication (Live Team 2 SpringBoot JWT — Contract 1)
- **Live REST API (`src/core/api/authApi.ts`):** Authentication uses the live Team 2 SpringBoot REST API directly. Do **NOT** reintroduce mock auth (`loginWithMock` / `mock_jwt_token_12345`) or Supabase.
  | Action | Method | Endpoint | Request / Response Types |
  |---|---|---|---|
  | Login | `POST` | `/auth/login` | `LoginRequest` → `AuthResponse` (`accessToken`, `tokenType`, `expiresIn`, `therapist`) |
  | Register | `POST` | `/auth/register` | `RegisterRequest` (`email`, `password`, `fullName`, `specialty?`, `licenseNumber?`) → `AuthResponse` |
  | Get Profile | `GET` | `/therapists/me` | → `Therapist` |
  | Update Profile | `PUT` | `/therapists/me` | `UpdateTherapistProfileRequest` (`fullName?`, `specialty?`, `therapeuticPreferences?`) → `Therapist` |
- **Storage & Security:** Store JWT Bearer tokens and `expiresAt` (`number | null`) via Zustand `persist` middleware in `localStorage` (`'therapist-auth'`). Never store raw passwords in client state.
- **Token Expiration & Rehydration:** `setAuth(token, therapist, expiresInSeconds?)` computes `expiresAt = Date.now() + expiresInSeconds * 1000` when provided (preserving existing `expiresAt` otherwise). `onRehydrateStorage` automatically calls `logout()` if `expiresAt` has passed or a legacy mock token is detected.
- **Store Contract (`useAuthStore`):** Exposes `token`, `therapist`, `expiresAt`, `isAuthenticated`, `isLoading`, `setAuth`, `setTherapist`, `logout`, `updateProfile`, `isTokenExpired`.
- **Login UX (`LoginPage.tsx`):** Supports Login/Register tabs, password visibility toggle (`Eye` / `EyeOff`), client-side validation with Hebrew error messages, and post-login redirect to `location.state.from` (`pathname + search`, falling back to `'/patients'`).

### Axios Client (`axiosClient.ts`)
- Single exported instance: `apiClient`.
- Base URL (`resolveApiBaseUrl()`): uses `'/api/v1'` in development (`import.meta.env.DEV`) when `VITE_API_BASE_URL` is unset (proxied by Vite's `/api` proxy in `vite.config.ts`), and normalizes `VITE_API_BASE_URL` (or `DEFAULT_API_BASE_URL` in production) with `/api/v1`.
- Request interceptor: attach `Authorization: Bearer {token}` from `useAuthStore.getState().token`.
- Response interceptor: on `401` (excluding `/auth/login` and `/auth/register`), call `logout()` and redirect to `/login`.

### Routing & Session Reliability (`AppRouter.tsx`, `ProtectedRoute.tsx`, `NotFoundPage.tsx`)
- Use `BrowserRouter` + `Routes` from `react-router-dom` v6.
- Protect all non-login routes with `<ProtectedRoute />` (`src/core/routes/ProtectedRoute.tsx`), which:
  - Checks `isAuthenticated` and `expiresAt` (redirecting to `/login` with `state={{ from: location }}`).
  - Performs silent startup verification once per session via `getCurrentTherapist()` (`GET /therapists/me`) and refreshes `therapist` via `setTherapist` without clobbering `expiresAt`.
  - Displays a pre-expiry warning banner when fewer than 5 minutes remain before `expiresAt` and auto-logs out upon expiration.
  - Synchronizes logout across browser tabs by listening to `window` `'storage'` events for `'therapist-auth'`.
- Route map:
  ```
  /login                      → LoginPage (public)
  /patients                   → PatientsListPage (protected)
  /patients/:patientId        → PatientCardPage (protected)
  /sessions/new               → NewSessionSetupPage (protected)
  /sessions/:sessionId/live   → LiveControlRoomPage (protected)
  /history                    → SessionArchivePage (protected)
  /profile                    → TherapistProfilePage (protected)
  *                           → NotFoundPage (404 fallback)
  ```
- Index `/` redirects to `/patients`.

### Global State (Zustand)
- Use Zustand v4 with `create<T>()` API.
- Apply `persist` middleware ONLY for auth state (`useAuthStore.ts`).
- `useNetworkStore.ts` (no `persist`) tracks `isOnline` via `window` `'online'`/`'offline'` listeners in `AppRouter.tsx` and drives a global RTL Hebrew offline banner when `!isOnline`.
- Do NOT use Redux, MobX, Context API, or any other state library.
- Stores must be named `use<Feature>Store.ts`.

### TypeScript
- All function parameters and return types must be explicitly typed.
- No `any` types — use `unknown` and narrow with type guards.
- Import types from `@/types/` only. Never redefine shared types locally.

---

## Team Contracts
- Exports `useAuthStore` and `useNetworkStore` hooks for other modules.
- Exports `apiClient` instance and `authApi.ts` helpers for `src/features/` and `src/live-session/`.
- Route changes must be coordinated with all team members.
