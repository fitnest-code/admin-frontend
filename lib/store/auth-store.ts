import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { useGymStore } from './gym-store'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
}

interface AuthState {
  user: AuthUser | null
  setSession: (payload: { user?: AuthUser | null }) => void
  clearSession: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      // The gym draft lives in localStorage: it belongs to one admin and must not outlive their session.
      setSession: ({ user = null }) => {
        if (get().user?.id !== user?.id) useGymStore.getState().resetGym()
        set({ user })
      },
      clearSession: () => {
        useGymStore.getState().resetGym()
        set({ user: null })
      },
    }),
    {
      name: 'fitnest-admin-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user }),
    },
  ),
)
