import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark';
export type FontSizePreference = 'small' | 'normal' | 'large' | 'xlarge';

export interface QuickSteeringPreset {
  id: string;
  label: string;
  instruction: string;
}

export const MAX_QUICK_STEERINGS = 6;

export function applyPreferencesToDocument(
  theme: ThemeMode,
  fontSize: FontSizePreference,
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.fontSize = fontSize;
}

interface PreferencesState {
  theme: ThemeMode;
  fontSize: FontSizePreference;
  quickSteerings: QuickSteeringPreset[];
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (fontSize: FontSizePreference) => void;
  addQuickSteering: (label: string, instruction: string) => void;
  removeQuickSteering: (id: string) => void;
}

function generatePresetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      fontSize: 'normal',
      quickSteerings: [],
      setTheme: (theme) => {
        set({ theme });
        applyPreferencesToDocument(theme, get().fontSize);
      },
      setFontSize: (fontSize) => {
        set({ fontSize });
        applyPreferencesToDocument(get().theme, fontSize);
      },
      addQuickSteering: (label, instruction) => {
        const cleanLabel = label.trim();
        const cleanInstruction = instruction.trim();
        if (!cleanLabel || !cleanInstruction) return;
        const current = Array.isArray(get().quickSteerings) ? get().quickSteerings : [];
        if (current.length >= MAX_QUICK_STEERINGS) return;
        set({
          quickSteerings: [
            ...current,
            {
              id: generatePresetId(),
              label: cleanLabel,
              instruction: cleanInstruction,
            },
          ],
        });
      },
      removeQuickSteering: (id) => {
        const current = Array.isArray(get().quickSteerings) ? get().quickSteerings : [];
        set({
          quickSteerings: current.filter((item) => item.id !== id),
        });
      },
    }),
    {
      name: 'therapist-preferences',
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyPreferencesToDocument(state.theme, state.fontSize);
        }
      },
    },
  ),
);
