import { create } from 'zustand';
export const useSeasonalLoading = create<{ loading: boolean; setLoading: (loading: boolean) => void }>((set) => ({
  loading: false,
  setLoading: (loading) => set({ loading }),
}));
