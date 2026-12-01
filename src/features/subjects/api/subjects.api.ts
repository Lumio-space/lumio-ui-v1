/**
 * Subjects API Service
 *
 * Interacts with backend subjects and teacher-subject assignment endpoints.
 *
 * Backend contracts:
 *   GET    /subjects                         → fetchSubjects (requires VIEW_SUBJECTS)
 *   POST   /subjects                         → createSubject ({ name, classIds, code, section, ... })
 *   PATCH  /subjects/:id                     → updateSubject
 *   DELETE /subjects/:id                     → deleteSubject
 *   POST   /subjects/:id/classes             → assignClassesToSubject ({ classIds }) (unsupported in current backend)
 *   POST   /teachers/assign-subject-to-teacher → assignTeacherToSubject ({ teacherId, classId, subjectId })
 *
 * Error handling is managed by the Axios response interceptor.
 */

import { apiClient } from '@/lib/api/axios';
import type {
  SubjectRecord,
  CreateSubjectPayload,
  UpdateSubjectPayload,
  SubjectOffering,
  SchoolSection,
  SubjectDepartment,
  SubjectType,
  SubjectStatus,
} from '../types';

export interface BackendSubjectOffering {
  id: string;
  subjectId?: string;
  classId?: string;
  classIds?: string[];
  teacherIds?: string[];
  section?: string;
  department?: string;
  type?: string;
}

export interface BackendSubjectItem {
  id: string;
  schoolId?: string;
  title?: string;
  name?: string;
  code?: string;
  section?: string;
  department?: string;
  type?: string;
  subjectType?: string;
  status?: string;
  createdOn?: string;
  createdAt?: string;
  updatedAt?: string;
  classIds?: string[];
  teacherIds?: string[];
  offerings?: Array<SubjectOffering | BackendSubjectOffering>;
}

export const SECTION_TO_BACKEND_ENUM: Record<string, string> = {
  Nursery: 'nursery',
  Primary: 'primary',
  'Junior Secondary': 'junior_secondary',
  'Senior Secondary': 'senior_secondary',
  nursery: 'nursery',
  primary: 'primary',
  junior_secondary: 'junior_secondary',
  senior_secondary: 'senior_secondary',
};

export const BACKEND_TO_SECTION_MAP: Record<string, SchoolSection> = {
  nursery: 'Nursery',
  Nursery: 'Nursery',
  primary: 'Primary',
  Primary: 'Primary',
  junior_secondary: 'Junior Secondary',
  'Junior Secondary': 'Junior Secondary',
  senior_secondary: 'Senior Secondary',
  'Senior Secondary': 'Senior Secondary',
};

const METADATA_STORAGE_KEY = 'lumio_subjects_metadata';

export interface SubjectLocalMeta {
  section?: SchoolSection;
  department?: SubjectDepartment;
  type?: SubjectType;
  status?: SubjectStatus;
  classIds?: string[];
}

export function getStoredMetadata(): Record<string, SubjectLocalMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(METADATA_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveSubjectMetadata(id: string, meta: SubjectLocalMeta) {
  if (typeof window === 'undefined') return;
  try {
    const all = getStoredMetadata();
    const cleanMeta = Object.fromEntries(
      Object.entries(meta).filter(([_, v]) => v !== undefined)
    );
    all[id] = { ...all[id], ...cleanMeta };
    localStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage write errors in restricted environments
  }
}

export function removeSubjectMetadata(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const all = getStoredMetadata();
    if (id in all) {
      delete all[id];
      localStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(all));
    }
  } catch {
    // Ignore storage write errors in restricted environments
  }
}

export function mapDepartmentToBackend(dept?: string): string | undefined {
  if (!dept) return undefined;
  if (dept === 'All departments' || dept === 'All') return 'All';
  return dept;
}

export function normalizeSubject(item: BackendSubjectItem): SubjectRecord {
  const storedMeta = getStoredMetadata()[item.id] || {};

  // Resolve section: prioritize item.section -> stored metadata -> fallback
  const rawSection = item.section || storedMeta.section;
  const mappedSection = rawSection ? BACKEND_TO_SECTION_MAP[rawSection] : undefined;
  const section: SchoolSection = mappedSection ?? storedMeta.section ?? 'Senior Secondary';

  const isSeniorSec = section === 'Senior Secondary';

  // Department: only Senior Secondary carries a department
  const rawDept = item.department || (isSeniorSec ? storedMeta.department : undefined);
  const normalizedDept =
    rawDept === 'All' ? 'All departments' : (rawDept as SubjectRecord['department']);

  // Subject type: only Senior Secondary carries admin-configurable subject type
  const rawType = item.type || item.subjectType || (isSeniorSec ? storedMeta.type : undefined);
  let normalizedType: SubjectRecord['type'] | undefined;
  if (rawType) {
    normalizedType =
      rawType.toLowerCase() === 'elective' ? 'Elective' : 'Compulsory';
  } else if (isSeniorSec) {
    normalizedType = undefined;
  }

  const classIds = item.classIds?.length ? item.classIds : (storedMeta.classIds || []);

  const rawStatus = (item.status || storedMeta.status || 'Active').toLowerCase();
  const status: SubjectStatus = rawStatus === 'inactive' ? 'Inactive' : 'Active';

  const fallbackTeacherIds = Array.isArray(item.teacherIds) ? item.teacherIds : [];
  const normalizedOfferings: SubjectOffering[] = [];
  const seenOfferingKeys = new Set<string>();

  for (const rawOffering of item.offerings || []) {
    const offeringObj = rawOffering as BackendSubjectOffering;
    const tIds = Array.isArray(offeringObj.teacherIds)
      ? offeringObj.teacherIds
      : fallbackTeacherIds;

    if (offeringObj.classId) {
      const key = `${offeringObj.subjectId || item.id}::${offeringObj.classId}`;
      if (!seenOfferingKeys.has(key)) {
        seenOfferingKeys.add(key);
        normalizedOfferings.push({
          id: offeringObj.id,
          subjectId: offeringObj.subjectId || item.id,
          classId: offeringObj.classId,
          teacherIds: tIds,
        });
      }
      continue;
    }

    const offeringClassIds = Array.isArray(offeringObj.classIds)
      ? offeringObj.classIds
      : classIds;
    for (const cId of offeringClassIds) {
      const key = `${item.id}::${cId}`;
      if (!seenOfferingKeys.has(key)) {
        seenOfferingKeys.add(key);
        normalizedOfferings.push({
          id: `${offeringObj.id}-${cId}`,
          subjectId: item.id,
          classId: cId,
          teacherIds: tIds,
        });
      }
    }
  }

  return {
    id: item.id,
    schoolId: item.schoolId,
    name: item.name || item.title || 'Untitled Subject',
    code: item.code || (item.name || item.title || 'SUB').slice(0, 3).toUpperCase(),
    section,
    department: isSeniorSec ? normalizedDept : undefined,
    type: isSeniorSec ? normalizedType : undefined,
    status,
    createdOn:
      item.createdOn ||
      (item.createdAt ? item.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10)),
    classIds,
    offerings: normalizedOfferings,
  };
}

export async function fetchSubjects(): Promise<SubjectRecord[]> {
  const MAX_PAGES = 50;
  const PAGE_LIMIT = 100;
  const collected: SubjectRecord[] = [];
  const seenIds = new Set<string>();

  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await apiClient.get<
      | BackendSubjectItem[]
      | {
          data?: BackendSubjectItem[];
          meta?: {
            page?: number;
            totalPages?: number;
            hasNextPage?: boolean;
          };
        }
    >('/subjects', {
      params: { page, limit: PAGE_LIMIT },
    });

    const rawData = Array.isArray(response.data)
      ? response.data
      : (response.data as { data?: BackendSubjectItem[] })?.data ?? [];

    for (const item of rawData) {
      const normalized = normalizeSubject(item);
      if (!normalized.id || !seenIds.has(normalized.id)) {
        if (normalized.id) seenIds.add(normalized.id);
        collected.push(normalized);
      }
    }

    const meta =
      response.data && !Array.isArray(response.data) ? response.data.meta : undefined;
    const hasMore =
      Boolean(meta?.hasNextPage) ||
      (typeof meta?.totalPages === 'number' && page < meta.totalPages);

    if (!hasMore || rawData.length === 0) {
      break;
    }
  }

  return collected;
}

export async function createSubject(
  payload: CreateSubjectPayload
): Promise<SubjectRecord> {
  const normalizedSection =
    SECTION_TO_BACKEND_ENUM[payload.section] ?? payload.section.toLowerCase();
  const isSeniorSecondary = normalizedSection === 'senior_secondary';

  const backendPayload: Record<string, unknown> = {
    name: payload.name.trim(),
    code: payload.code.trim().toUpperCase(),
    section: normalizedSection,
    schoolLevel: normalizedSection, // satisfies @ValidateIf((dto) => dto.schoolLevel === 'senior_secondary')
    classIds: payload.classIds ?? [],
    status: payload.status,
  };

  if (isSeniorSecondary) {
    if (payload.department) {
      backendPayload.department = mapDepartmentToBackend(payload.department);
    }
    backendPayload.subjectType = payload.type
      ? payload.type.toLowerCase()
      : 'compulsory';
  } else {
    // Non-senior secondary subjects are strictly compulsory in the backend service
    backendPayload.subjectType = 'compulsory';
  }

  const response = await apiClient.post<
    BackendSubjectItem | { subject: BackendSubjectItem; attachedClasses?: string[] }
  >('/subjects', backendPayload);

  const resData = response.data;
  const raw = ((resData as { subject?: BackendSubjectItem }).subject || resData) as BackendSubjectItem;

  // Requirement: Creating a subject must NOT automatically assign it to classes.
  // The subject is created only; classes are explicitly assigned in the subsequent step.
  const explicitClassIds = payload.classIds ?? [];

  // Merge the frontend user selection with backend returned record
  const createdRecord: SubjectRecord = {
    id: raw.id,
    schoolId: raw.schoolId,
    name: payload.name.trim(),
    code: payload.code.trim().toUpperCase(),
    section: payload.section,
    department: isSeniorSecondary ? payload.department : undefined,
    type: isSeniorSecondary ? payload.type : undefined,
    status: payload.status,
    createdOn:
      raw.createdOn ||
      (raw.createdAt ? raw.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10)),
    classIds: explicitClassIds,
    offerings: [],
  };

  // Persist metadata to local cache so subsequent fetchSubjects preserves the configuration
  saveSubjectMetadata(createdRecord.id, {
    section: createdRecord.section,
    department: createdRecord.department,
    type: createdRecord.type,
    status: createdRecord.status,
    classIds: explicitClassIds,
  });

  return createdRecord;
}


export async function updateSubject(
  id: string,
  payload: UpdateSubjectPayload
): Promise<SubjectRecord> {
  const backendPayload: Record<string, unknown> = {};
  if (payload.name !== undefined || (payload as any).title !== undefined) {
    const rawTitle = ((payload as any).title ?? payload.name)?.trim();
    backendPayload.title = rawTitle;
  }
  if (payload.code !== undefined) backendPayload.code = payload.code.trim().toUpperCase();
  if (payload.status !== undefined) backendPayload.status = payload.status;
  if (payload.section !== undefined) {
    const normalizedSection =
      SECTION_TO_BACKEND_ENUM[payload.section] ?? payload.section.toLowerCase();
    backendPayload.section = normalizedSection;
    backendPayload.schoolLevel = normalizedSection;
  }
  if (payload.department !== undefined) {
    backendPayload.department = mapDepartmentToBackend(payload.department);
  }
  if (payload.type !== undefined) {
    backendPayload.subjectType = payload.type.toLowerCase();
  }
  if (payload.classIds !== undefined) {
    backendPayload.classIds = payload.classIds;
  }
  if ((payload as any).subjectId !== undefined) {
    backendPayload.subjectId = (payload as any).subjectId;
  } else if (backendPayload.title !== undefined && backendPayload.code !== undefined) {
    backendPayload.subjectId = id;
  }

  const response = await apiClient.patch<BackendSubjectItem>(
    `/subjects/${id}`,
    backendPayload
  );
  if (
    payload.section !== undefined ||
    payload.department !== undefined ||
    payload.type !== undefined ||
    payload.status !== undefined ||
    payload.classIds !== undefined
  ) {
    saveSubjectMetadata(id, {
      section: payload.section,
      department: payload.department,
      type: payload.type,
      status: payload.status,
      classIds: payload.classIds,
    });
  }
  return normalizeSubject(response.data);
}

export async function deleteSubject(id: string): Promise<{ success: boolean; message?: string }> {
  const response = await apiClient.delete<{ success: boolean; message?: string }>(
    `/subjects/${id}`
  );
  removeSubjectMetadata(id);
  return response.data;
}

export async function assignClassesToSubject(
  subjectId: string,
  classIds: string[]
): Promise<{ success: boolean; classIds: string[] }> {
  const response = await apiClient.post<{
    success?: boolean;
    subjectId?: string;
    attachedClassIds?: string[];
    classIds?: string[];
  }>(`/subjects/${subjectId}/classes`, { classIds });
  return {
    success: response.data?.success ?? true,
    classIds: response.data?.attachedClassIds ?? response.data?.classIds ?? classIds,
  };
}

export async function removeSubjectTeacherAssignment(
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

export async function assignTeacherToSubject(
  teacherId: string,
  classId: string,
  subjectId: string
): Promise<{ success: boolean; message?: string }> {
  // Uses existing backend route: POST /teachers/assign-subject-to-teacher
  const response = await apiClient.post<{ success?: boolean; message?: string }>(
    '/teachers/assign-subject-to-teacher',
    { teacherId, classId, subjectId }
  );
  return { success: true, ...response.data };
}
