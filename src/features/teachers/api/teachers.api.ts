/**
 * Teachers API
 *
 * Endpoints (from teachers.controller.ts and invitations.controller.ts):
 *   GET    /teachers             → getTeachers (requires MANAGE_TEACHERS permission)
 *   DELETE /teachers/:teacherId  → removeTeacher (requires MANAGE_TEACHERS permission)
 *   POST   /invites/teachers     → inviteTeacher (requires INVITE_TEACHER permission)
 *
 * Authentication is handled by backend JWT + RBAC guards.
 * Shared apiClient normalizes errors through the response interceptor.
 */

import { apiClient } from '@/lib/api/axios';
import type {
  TeacherRecord,
  MyTeacherAssignmentsResponse,
  InviteTeacherPayload,
  InviteTeacherResponse,
  ValidateInvitationResponse,
  AcceptInvitationPayload,
  AcceptInvitationResult,
  AcceptExistingPayload,
  AcceptExistingResult,
  DeclineInvitationPayload,
  DeclineInvitationResponse,
} from '../types';

export function normalizeTeacherRecord(raw: any): TeacherRecord {
  if (!raw || typeof raw !== 'object') {
    return raw as TeacherRecord;
  }

  const user = raw.user || {};
  const fullName =
    raw.fullName ||
    raw.name ||
    user.fullName ||
    user.name ||
    (raw.firstName && raw.lastName ? `${raw.firstName} ${raw.lastName}`.trim() : undefined) ||
    (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}`.trim() : undefined);

  const email = raw.email || user.email;
  const phone = raw.phone ?? user.phone ?? null;
  const avatar = raw.avatar || user.avatar;
  const id = raw.membershipId || raw.id;
  const userId = raw.teacherId || raw.userId || id;

  return {
    ...raw,
    id,
    userId,
    teacherId: raw.teacherId || userId,
    membershipId: raw.membershipId || id,
    fullName,
    name: fullName,
    email,
    phone,
    avatar,
    classes: Array.isArray(raw.classes) ? raw.classes : [],
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
  };
}

export async function fetchTeachers(): Promise<TeacherRecord[]> {
  const MAX_PAGES = 50;
  const PAGE_LIMIT = 100;
  const collected: any[] = [];
  const seenKeys = new Set<string>();

  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await apiClient.get<
      | TeacherRecord[]
      | {
          data?: TeacherRecord[];
          teachers?: TeacherRecord[];
          items?: TeacherRecord[];
          meta?: {
            page?: number;
            limit?: number;
            total?: number;
            totalPages?: number;
            hasNextPage?: boolean;
          };
        }
    >('/teachers', {
      params: { page, limit: PAGE_LIMIT },
    });

    const resData = response.data;
    let items: any[] = [];
    let meta:
      | {
          page?: number;
          totalPages?: number;
          hasNextPage?: boolean;
        }
      | undefined;

    if (Array.isArray(resData)) {
      items = resData;
    } else if (resData && typeof resData === 'object') {
      meta = resData.meta;
      if (Array.isArray(resData.data)) items = resData.data;
      else if (Array.isArray(resData.teachers)) items = resData.teachers;
      else if (Array.isArray(resData.items)) items = resData.items;
    }

    for (const item of items) {
      const normalized = normalizeTeacherRecord(item);
      const dedupeKey = normalized.userId || normalized.teacherId || normalized.id;
      if (!dedupeKey || !seenKeys.has(dedupeKey)) {
        if (dedupeKey) seenKeys.add(dedupeKey);
        collected.push(normalized);
      }
    }

    const hasMore =
      Boolean(meta?.hasNextPage) ||
      (typeof meta?.totalPages === 'number' && page < meta.totalPages);

    if (!hasMore || items.length === 0) {
      break;
    }
  }

  return collected;
}

export async function fetchMyTeacherAssignments(): Promise<MyTeacherAssignmentsResponse> {
  const response = await apiClient.get<MyTeacherAssignmentsResponse>(
    '/teachers/me/assignments'
  );
  const data = response.data;
  return {
    classes: Array.isArray(data?.classes) ? data.classes : [],
    subjects: Array.isArray(data?.subjects) ? data.subjects : [],
  };
}

export async function inviteTeacher(
  payload: InviteTeacherPayload
): Promise<InviteTeacherResponse> {
  const response = await apiClient.post<InviteTeacherResponse>(
    '/invites/teachers',
    {
      email: payload.email,
      classId: payload.classId,
      assignmentType: payload.assignmentType ?? 'none',
    }
  );
  return response.data;
}

export async function setFormTeacher(
  classId: string,
  teacherId: string
): Promise<{ message: string; classId: string; teacherId: string }> {
  const response = await apiClient.post<{ message: string; classId: string; teacherId: string }>(
    '/teachers/form-teacher',
    { classId, teacherId }
  );
  return response.data;
}

export async function assignSubjectToTeacher(
  teacherId: string,
  classId: string,
  subjectId: string
): Promise<{ message?: string; teacherId: string; classId: string; subjectId: string; id?: string }> {
  const response = await apiClient.post<{ message?: string; teacherId: string; classId: string; subjectId: string; id?: string }>(
    '/teachers/assign-subject-to-teacher',
    { teacherId, classId, subjectId }
  );
  return response.data;
}

export async function assignSubjectToTeacherBatch(
  teacherId: string,
  classIds: string[],
  subjectId: string
): Promise<{ success: boolean; teacherId: string; subjectId: string; classIds: string[] }> {
  const response = await apiClient.post<{
    success: boolean;
    teacherId: string;
    subjectId: string;
    classIds: string[];
  }>('/teachers/assign-subject-to-teacher/batch', {
    teacherId,
    classIds,
    subjectId,
  });
  return response.data;
}

export async function removeFormTeacher(
  classId: string
): Promise<{ id: string; formTeacher: string | null }> {
  const response = await apiClient.delete<{ id: string; formTeacher: string | null }>(
    `/teachers/form-teacher/${encodeURIComponent(classId)}`
  );
  return response.data;
}

export async function removeSubjectAssignment(
  teacherId: string,
  classId: string,
  subjectId: string
): Promise<{ success: boolean; message?: string }> {
  const response = await apiClient.delete<{ success: boolean; message?: string }>(
    '/teachers/assignments/subject',
    {
      data: { teacherId, classId, subjectId },
    }
  );
  return response.data;
}

export async function removeTeacher(
  teacherId: string
): Promise<{ message: string }> {
  const response = await apiClient.delete<{ message: string }>(
    `/teachers/${teacherId}`
  );
  return response.data;
}

export async function updateTeacherStatus(
  teacherId: string,
  status: 'active' | 'suspended' | 'left'
): Promise<{ id: string; status: string }> {
  const response = await apiClient.patch<{ id: string; status: string }>(
    `/teachers/${teacherId}/status`,
    { status }
  );
  return response.data;
}

import * as invitationsApi from '@/features/invitations/api/invitations.api';

export const validateInvitationToken = (token: string) =>
  invitationsApi.validateInvitationToken(token);

export const acceptNewUserInvitation = (payload: AcceptInvitationPayload) =>
  invitationsApi.acceptNewUserInvitation(payload);

export const acceptExistingUserInvitation = (payload: AcceptExistingPayload) =>
  invitationsApi.acceptExistingUserInvitation(payload);

export const declineInvitation = (payload: DeclineInvitationPayload) =>
  invitationsApi.declineInvitation(payload);

export const cancelInvitation = (invitationIdOrToken: string) =>
  invitationsApi.cancelInvitation(invitationIdOrToken);

export const fetchPendingInvitations = () =>
  invitationsApi.fetchPendingInvitations();



