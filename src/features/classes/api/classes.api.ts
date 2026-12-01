/**
 * Classes API
 *
 * Endpoints (from classes.controller.ts):
 *   GET  /classes/        → getClasses  (requires VIEW_CLASS permission)
 *   POST /classes/create  → createClass (requires CREATE_CLASS permission)
 *
 * Authentication is handled by the backend JWT + RBAC guards.
 * The shared apiClient handles error normalisation via the response
 * interceptor — callers receive plain Error objects with message strings.
 */

import { apiClient } from '@/lib/api/axios';
import { extractActiveClasses } from '../constants';
import type { ClassRecord, CreateClassPayload } from '../types';

const LEGACY_GRADE_MAP: Record<string, string> = {
  kindergarten: 'nursery3',
  'Primary 1': 'Primary1',
  'Primary 2': 'Primary2',
  'Primary 3': 'Primary3',
  'Primary 4': 'Primary4',
  'Primary 5': 'Primary5',
  'Primary 6': 'Primary6',
  'JSS 1': 'JSS1',
  'JSS 2': 'JSS2',
  'JSS 3': 'JSS3',
  'SSS 1': 'SSS1',
  'SSS 2': 'SSS2',
  'SSS 3': 'SSS3',
};

export function normalizeGradeLevelForBackend(gradeLevel: string): string {
  return LEGACY_GRADE_MAP[gradeLevel] ?? gradeLevel;
}

export async function fetchClasses(): Promise<ClassRecord[]> {
  const MAX_PAGES = 50;
  const PAGE_LIMIT = 100;
  const collected: ClassRecord[] = [];
  const seenIds = new Set<string>();

  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await apiClient.get<
      | ClassRecord[]
      | {
          data: ClassRecord[];
          meta?: {
            page?: number;
            totalPages?: number;
            hasNextPage?: boolean;
          };
        }
    >('/classes/', {
      params: { page, limit: PAGE_LIMIT },
    });

    const activePageItems = extractActiveClasses<ClassRecord>(response.data);
    for (const cls of activePageItems) {
      if (!cls.id || !seenIds.has(cls.id)) {
        if (cls.id) seenIds.add(cls.id);
        collected.push(cls);
      }
    }

    const meta =
      response.data && !Array.isArray(response.data) ? response.data.meta : undefined;
    const rawLength = Array.isArray(response.data)
      ? response.data.length
      : Array.isArray(response.data?.data)
      ? response.data.data.length
      : 0;
    const hasMore =
      Boolean(meta?.hasNextPage) ||
      (typeof meta?.totalPages === 'number' && page < meta.totalPages);

    if (!hasMore || rawLength === 0) {
      break;
    }
  }

  return collected;
}

export async function createClass(payload: CreateClassPayload): Promise<ClassRecord> {
  const isSeniorSecondary = payload.schoolLevel === 'senior_secondary';

  const cleanPayload: Record<string, unknown> = {
    schoolLevel: payload.schoolLevel,
    gradeLevel: normalizeGradeLevelForBackend(payload.gradeLevel),
    gradeSection: payload.gradeSection,
    room: payload.room,
    capacity: payload.capacity,
  };

  // Frontend bridge for backend class-validator @IsString() and PostgreSQL check constraint:
  // - Senior Secondary classes receive their selected department ('Science', 'Arts', 'Commercial')
  // - Nursery, Primary, and Junior Secondary classes send 'Nill' to satisfy backend validation
  cleanPayload.department = isSeniorSecondary && payload.department
    ? String(payload.department)
    : 'Nill';

  const response = await apiClient.post<ClassRecord>('/classes/create', cleanPayload);
  return response.data;
}

export async function deleteClass(id: string): Promise<{ success: boolean }> {
  const response = await apiClient.delete<{ success: boolean }>(`/classes/${id}`);
  return response.data;
}

export async function updateClass(id: string, payload: import('../types').UpdateClassPayload): Promise<ClassRecord> {
  const isSeniorSecondary = payload.schoolLevel === 'senior_secondary';

  const cleanPayload: Record<string, unknown> = {};
  if (payload.schoolLevel !== undefined) cleanPayload.schoolLevel = payload.schoolLevel;
  if (payload.gradeLevel !== undefined) {
    cleanPayload.gradeLevel = normalizeGradeLevelForBackend(payload.gradeLevel);
  }
  if (payload.gradeSection !== undefined) cleanPayload.gradeSection = payload.gradeSection;
  if (payload.room !== undefined) cleanPayload.room = payload.room;
  if (payload.capacity !== undefined) cleanPayload.capacity = payload.capacity;

  if (payload.department !== undefined || payload.schoolLevel !== undefined) {
    cleanPayload.department = isSeniorSecondary && payload.department && payload.department !== 'Nill'
      ? String(payload.department)
      : 'Nill';
  }

  const response = await apiClient.patch<ClassRecord>(`/classes/${id}`, cleanPayload);
  return response.data;
}


