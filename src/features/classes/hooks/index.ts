'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { classQueryKeys, filterActiveClasses } from '../constants';
import { subjectQueryKeys }          from '@/features/subjects/constants';
import { teacherQueryKeys }          from '@/features/teachers/constants';
import { adminDashboardQueryKeys }   from '@/features/dashboard/hooks/useAdminDashboard';
import { fetchClasses, createClass, deleteClass, updateClass } from '../api/classes.api';
import type { CreateClassPayload, UpdateClassPayload }   from '../types';

/**
 * Query hook — fetches the list of active classes for the current school.
 * The school context is resolved server-side via @CurrentMembership.
 */
export function useClasses(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: classQueryKeys.lists(),
    queryFn:  fetchClasses,
    select:   filterActiveClasses,
    staleTime: 0,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Mutation hook — creates a new class.
 *
 * No onError handler here: the calling component owns the error display
 * (following the LoginForm / ForgotPasswordForm inline-error pattern).
 *
 * onSuccess invalidates classes and subjects queries so the new class
 * is immediately available across the application.
 */
export function useCreateClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateClassPayload) => createClass(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: subjectQueryKeys.all });
    },
  });
}

/**
 * Mutation hook — updates an existing class.
 */
export function useUpdateClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateClassPayload }) =>
      updateClass(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: subjectQueryKeys.all });
    },
  });
}

/**
 * Mutation hook — deletes a class by ID.
 */
export function useDeleteClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteClass(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: subjectQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: teacherQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: adminDashboardQueryKeys.all });
    },
  });
}


