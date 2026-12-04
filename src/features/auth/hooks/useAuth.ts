'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  useAuthStore,
  type AuthMembership,
} from '@/stores/auth.store'
import { useSchoolStore } from '@/stores/school.store'
import { apiClient } from '@/lib/api/axios'
import { filterActiveMemberships, type Role } from '@/types/auth.types'

import {
    loginUser,
    logoutUser,
    forgotPassword,
    resetPassword
} from '../services/auth.api'

import type { LoginFormValues } from '@/features/auth/schemas/login.schema'
import type { ForgotPasswordFormValues } from '@/features/auth/schemas/forgot-password.schema'
import type { ResetPasswordFormValues } from "@/features/auth/schemas/reset-password.schema";
import type { LoginResponse, PendingInvitation } from '../types';

export interface UseLoginOptions {
  onPendingInvitation?: (invitation: PendingInvitation, data: LoginResponse) => void;
  onSuccess?: (data: LoginResponse, variables: LoginFormValues) => void;
}

type ResetPasswordMutationValues = Pick<ResetPasswordFormValues, 'newPassword'> & {
  token: string
}

function setAuthCookie(token: string | null | undefined, remember: boolean) {
  if (!token || token === 'undefined' || token === 'null') {
    return;
  }
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24
  document.cookie = `token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`
}

function setSchoolCookie(schoolId: string | null | undefined, remember: boolean = false) {
  if (!schoolId || schoolId === 'undefined' || schoolId === 'null') {
    return;
  }
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24
  document.cookie = `schoolId=${schoolId}; path=/; max-age=${maxAge}; SameSite=Lax`
}

function clearSchoolCookie() {
  document.cookie = 'schoolId=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax'
}

function clearAuthCookie() {
  document.cookie = 'token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax'
  document.cookie = 'access_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax'
  clearSchoolCookie()
}

export function useLogin(options?: UseLoginOptions) {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated)
  const setUser          = useAuthStore((s) => s.setUser)

  return useMutation({
    mutationFn: (values: LoginFormValues) => loginUser(values),
    onSuccess: (data, variables) => {
      const token = data.token || data.accessToken
      if (token) {
        setAuthCookie(token, variables.rememberMe ?? false)
        setAuthenticated(true)
      }

      const user = data.user
      const rawActiveMemberships = filterActiveMemberships(data.memberships)
      const firstMembership =
        (user?.schoolId
          ? rawActiveMemberships.find((m) => m.schoolId === user.schoolId)
          : undefined) ?? rawActiveMemberships[0]
      const activeMemberships: AuthMembership[] = rawActiveMemberships.map((m) => ({
        schoolId: m.schoolId,
        role: m.role,
        schoolName: m.schoolName,
        status: m.status,
        classId: m.classId,
      }))
      const membershipFormClass = firstMembership?.assignments?.classes?.find(
        (c) => c.isFormTeacher
      )
      const schoolId =
        user?.schoolId ||
        firstMembership?.schoolId
      const role =
        user?.role ||
        (firstMembership?.role as Role | undefined)
      const name = user?.name || user?.fullName || user?.email?.split('@')[0] || 'User'
      const classId =
        user?.classId ||
        firstMembership?.classId ||
        membershipFormClass?.classId ||
        membershipFormClass?.id

      if (schoolId) {
        setSchoolCookie(schoolId, variables.rememberMe ?? false)
        if (firstMembership?.schoolName) {
          useSchoolStore.getState().setSchoolName(firstMembership.schoolName)
        }
      } else {
        clearSchoolCookie()
        useSchoolStore.getState().clearSchool()
      }

      setUser({
        id: user?.id,
        fullName: user?.fullName,
        teacherId: user?.teacherId || user?.id,
        name,
        email: user?.email ?? '',
        role,
        schoolId,
        classId,
        memberships: activeMemberships.map((m) => ({
          schoolId: m.schoolId,
          role: m.role,
          schoolName: m.schoolName,
          status: m.status,
          classId: m.classId,
        })),
      })

      options?.onSuccess?.(data, variables)

      // If user has no active school membership but has pending invitation(s):
      const hasActiveSchool = Boolean(schoolId || activeMemberships.length > 0);
      const firstPending = data.pendingInvitations?.[0];

      if (!hasActiveSchool && firstPending && options?.onPendingInvitation) {
        options.onPendingInvitation(firstPending, data);
        return;
      }

      const callbackUrl = searchParams?.get('callbackUrl')
      const destination =
        callbackUrl && callbackUrl.startsWith('/') && !callbackUrl.startsWith('//')
          ? callbackUrl
          : '/dashboard'
      if (typeof window !== 'undefined') {
        window.location.href = destination
      } else {
        router.push(destination)
      }
    },
  })
}

export function useLogout() {
  const router = useRouter()
  const clearUser = useAuthStore((s) => s.clearUser)

  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      clearAuthCookie()
      clearUser()
      useSchoolStore.getState().clearSchool()
      if (typeof window !== 'undefined') {
        window.location.href = '/login'
      } else {
        router.push('/login')
      }
    },
    onError: () => {
      clearAuthCookie()
      clearUser()
      useSchoolStore.getState().clearSchool()
      if (typeof window !== 'undefined') {
        window.location.href = '/login'
      } else {
        router.push('/login')
      }
    },
  })
}

export function useForgotPassword(options?: {
  onSuccess?: () => void
  onError?: () => void
}) {
  return useMutation({
    mutationFn: (values: ForgotPasswordFormValues) =>
        forgotPassword(values),

    onSuccess: () => {
      options?.onSuccess?.()
    },

    onError: () => {
      options?.onError?.()
    },
  })
}

export function useResetPassword(options?: {
  onSuccess?: () => void
  onError?: () => void
}) {
  return useMutation({
    mutationFn: ( values: ResetPasswordMutationValues) =>
        resetPassword(values.token, values),

    onSuccess: () => {
      options?.onSuccess?.()
    },

    onError: () => {
      options?.onError?.()
    },
  })
}

export function useSwitchSchool() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const setUser = useAuthStore((s) => s.setUser)
  const setSchoolName = useSchoolStore((s) => s.setSchoolName)

  return useMutation({
    mutationFn: async (nextSchoolId: string) => {
      const currentUser = useAuthStore.getState().user
      if (!currentUser) {
        throw new Error('Authentication required to switch school workspace.')
      }

      const activeMemberships = filterActiveMemberships(currentUser.memberships)
      const nextMembership = activeMemberships.find(
        (m) => m.schoolId === nextSchoolId
      )
      if (!nextMembership) {
        throw new Error('Selected school membership is not active.')
      }

      // Verify school membership context with backend before switching UI workspace or cookies
      await apiClient.get('/announcements', {
        params: { page: 1, limit: 1 },
        headers: { 'x-school-id': nextMembership.schoolId },
        _skipGlobalForbiddenLogout: true,
      })

      return nextMembership
    },
    onSuccess: async (nextMembership) => {
      const latestUser = useAuthStore.getState().user
      if (!latestUser) return

      await queryClient.cancelQueries()
      queryClient.removeQueries()

      setSchoolCookie(nextMembership.schoolId, true)
      useSchoolStore.getState().clearSchool()
      if (nextMembership.schoolName) {
        setSchoolName(nextMembership.schoolName)
      }
      setUser({
        ...latestUser,
        schoolId: nextMembership.schoolId,
        role: nextMembership.role,
        classId: nextMembership.classId,
      })
      router.refresh?.()
    },
  })
}

/** Cookie helpers — exported so the OnboardingWizard can set auth on completion. */
export { setAuthCookie, setSchoolCookie, clearSchoolCookie, clearAuthCookie }