import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Therapist, UpdateTherapistProfileRequest } from '@/types/patient.types';

// ── Types ─────────────────────────────────────────────────────────────────
export interface AuthState {
  token: string | null;
  therapist: Therapist | null;
  expiresAt: number | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setAuth: (token: string, therapist: Therapist, expiresInSeconds?: number) => void;
  setTherapist: (therapist: Therapist) => void;
  logout: () => void;
  updateProfile: (partial: UpdateTherapistProfileRequest) => void;
  isTokenExpired: () => boolean;
}

// ── Store ──────────────────────────────────────────────────────────────────
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      therapist: null,
      expiresAt: null,
      isAuthenticated: false,
      isLoading: false,

      setAuth: (token, therapist, expiresInSeconds) =>
        set((state) => ({
          token,
          therapist,
          expiresAt:
            expiresInSeconds !== undefined && expiresInSeconds > 0
              ? Date.now() + expiresInSeconds * 1000
              : state.expiresAt,
          isAuthenticated: true,
          isLoading: false,
        })),

      setTherapist: (therapist) =>
        set({
          therapist,
        }),

      logout: () =>
        set({
          token: null,
          therapist: null,
          expiresAt: null,
          isAuthenticated: false,
          isLoading: false,
        }),

      updateProfile: (partial) =>
        set((state) => ({
          therapist: state.therapist
            ? {
                ...state.therapist,
                ...partial,
                updatedAt: new Date().toISOString(),
              }
            : null,
        })),

      isTokenExpired: () => {
        const { expiresAt } = get();
        return expiresAt !== null && Date.now() >= expiresAt;
      },
    }),
    {
      name: 'therapist-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        token: state.token,
        therapist: state.therapist,
        expiresAt: state.expiresAt,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const isExpired = state.expiresAt !== null && Date.now() >= state.expiresAt;
        if (state.token === 'mock_jwt_token_12345' || isExpired) {
          state.logout();
        }
      },
    },
  ),
);
