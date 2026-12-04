import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import {
  normalizeRole,
  isActiveMembership,
  filterActiveMemberships,
  type UserRole,
} from '@/types/auth.types'

const safeStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
}

export { isActiveMembership, filterActiveMemberships }

export interface AuthMembership {
  schoolId:   string
  role:       string
  schoolName: string
  status:     string
  classId?:   string
}

export interface AuthUser {
  id?:          string
  name:         string
  fullName?:    string
  teacherId?:   string
  email:        string
  role?:        string
  schoolId?:    string
  classId?:     string
  memberships?: AuthMembership[]
  children?:    any[]
}

interface AuthState {
  role:             UserRole | null
  isAuthenticated:  boolean
  setAuthenticated: (value: boolean) => void
  /** Populated by useLogin / OnboardingWizard on completion; read by Topbar. */
  user:             AuthUser | null
  setUser:          (user: AuthUser | null) => void
  clearUser:        () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      role:             null,
      isAuthenticated:  false,
      setAuthenticated: (value) => set({ isAuthenticated: value }),
      user:             null,
      setUser:          (user) => {
        const canonicalRole = normalizeRole(user?.role);
        set({
          user,
          role: canonicalRole,
          isAuthenticated: !!user,
        });
      },
      clearUser: () => {
        set({
          user: null,
          role: null,
          isAuthenticated: false,
        });
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.removeItem('lumio-auth');
          } catch {
            // ignore
          }
        }
      },
    }),
    {
      name: 'lumio-auth',
      partialize: (state) => ({ role: state.role, user: state.user }),
      storage: createJSONStorage(() => {
        if (typeof window === 'undefined' || !window.localStorage) {
          return safeStorage
        }

        return window.localStorage
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.user) {
          state.role = normalizeRole(state.user.role);
          state.isAuthenticated = true;
        } else if (state) {
          state.role = null;
          state.isAuthenticated = false;
        }
      },
    }
  )
)
