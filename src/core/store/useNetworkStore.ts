import { create } from 'zustand';

export interface NetworkState {
  isOnline: boolean;
  setOnline: (value: boolean) => void;
}

export const useNetworkStore = create<NetworkState>((set) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  setOnline: (value: boolean) => set({ isOnline: value }),
}));
