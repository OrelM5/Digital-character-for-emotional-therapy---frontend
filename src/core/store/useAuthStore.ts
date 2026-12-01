import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Therapist, UpdateTherapistProfileRequest } from '@/types/patient.types';

// ── Types ─────────────────────────────────────────────────────────────────
export interface AuthState {
  token: string | null;
  therapist: Therapist | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setAuth: (token: string, therapist: Therapist) => void;
  logout: () => void;
  updateProfile: (partial: UpdateTherapistProfileRequest) => void;
}

// ── Store ──────────────────────────────────────────────────────────────────
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      therapist: null,
      isAuthenticated: false,
      isLoading: false,

      setAuth: (token, therapist) =>
        set({
          token,
          therapist,
          isAuthenticated: true,
          isLoading: false,
        }),

      logout: () =>
        set({
          token: null,
          therapist: null,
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
    }),
    {
      name: 'therapist-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        token: state.token,
        therapist: state.therapist,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && state.token === 'mock_jwt_token_12345') {
          state.logout();
        }
      },
    },
  ),
);
