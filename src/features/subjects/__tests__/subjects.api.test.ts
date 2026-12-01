// @vitest-environment jsdom
/**
 * subjects.api — unit tests
 *
 * Verifies:
 * - normalizeSubject properly maps backend enum to SchoolSection
 * - normalizeSubject does not force Nursery/Primary/JSS to Senior Secondary
 * - normalizeSubject attaches department and type only when section is Senior Secondary
 * - createSubject preserves payload section, department, type and attached classes
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  normalizeSubject,
  fetchSubjects,
  createSubject,
  saveSubjectMetadata,
  getStoredMetadata,
  assignClassesToSubject,
  removeSubjectTeacherAssignment,
  deleteSubject,
  BACKEND_TO_SECTION_MAP,
} from '../api/subjects.api';
import { apiClient } from '@/lib/api/axios';

const storageMock: Record<string, string> = {};
const localStorageMock = {
  getItem: vi.fn((key: string) => storageMock[key] ?? null),
  setItem: vi.fn((key: string, val: string) => {
    storageMock[key] = val;
  }),
  clear: vi.fn(() => {
    Object.keys(storageMock).forEach((k) => delete storageMock[k]);
  }),
  removeItem: vi.fn((key: string) => {
    delete storageMock[key];
  }),
};
Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
  configurable: true,
});

vi.mock('@/lib/api/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('subjects.api', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  describe('BACKEND_TO_SECTION_MAP', () => {
    it('maps lowercase backend enums to title-cased SchoolSection', () => {
      expect(BACKEND_TO_SECTION_MAP['nursery']).toBe('Nursery');
      expect(BACKEND_TO_SECTION_MAP['primary']).toBe('Primary');
      expect(BACKEND_TO_SECTION_MAP['junior_secondary']).toBe('Junior Secondary');
      expect(BACKEND_TO_SECTION_MAP['senior_secondary']).toBe('Senior Secondary');
    });
  });

  describe('normalizeSubject', () => {
    it('preserves Nursery section and does not add department/type', () => {
      const item = {
        id: 'sub-1',
        title: 'Number Work',
        code: 'NUM',
        section: 'nursery',
      };

      const normalized = normalizeSubject(item);
      expect(normalized.section).toBe('Nursery');
      expect(normalized.department).toBeUndefined();
      expect(normalized.type).toBeUndefined();
    });

    it('preserves Primary section and does not add department/type', () => {
      const item = {
        id: 'sub-2',
        title: 'Basic Science',
        code: 'BSC',
        section: 'primary',
      };

      const normalized = normalizeSubject(item);
      expect(normalized.section).toBe('Primary');
      expect(normalized.department).toBeUndefined();
      expect(normalized.type).toBeUndefined();
    });

    it('preserves Junior Secondary section and does not add department/type', () => {
      const item = {
        id: 'sub-3',
        title: 'Basic Technology',
        code: 'BTC',
        section: 'junior_secondary',
      };

      const normalized = normalizeSubject(item);
      expect(normalized.section).toBe('Junior Secondary');
      expect(normalized.department).toBeUndefined();
      expect(normalized.type).toBeUndefined();
    });

    it('maps Senior Secondary section and retains department and subject type', () => {
      const item = {
        id: 'sub-4',
        title: 'Physics',
        code: 'PHY',
        section: 'senior_secondary',
        department: 'Science',
        subjectType: 'compulsory',
      };

      const normalized = normalizeSubject(item);
      expect(normalized.section).toBe('Senior Secondary');
      expect(normalized.department).toBe('Science');
      expect(normalized.type).toBe('Compulsory');
    });

    it('uses stored metadata if backend returns sparse record without section', () => {
      saveSubjectMetadata('sub-5', {
        section: 'Primary',
        status: 'Active',
      });

      const sparseItem = {
        id: 'sub-5',
        title: 'English Language',
        code: 'ENG',
      };

      const normalized = normalizeSubject(sparseItem);
      expect(normalized.section).toBe('Primary');
      expect(normalized.department).toBeUndefined();
    });
  });

  describe('createSubject', () => {
    it('creates Nursery subject, sends schoolLevel to backend, and returns Nursery record', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: {
          subject: {
            id: 'sub-n-100',
            schoolId: 'sch-1',
            title: 'Rhymes',
            code: 'RHY',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
          attachedClasses: ['cls-nur-1', 'cls-nur-2'],
        },
      });

      const result = await createSubject({
        name: 'Rhymes',
        code: 'RHY',
        section: 'Nursery',
        status: 'Active',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/subjects', expect.objectContaining({
        name: 'Rhymes',
        code: 'RHY',
        section: 'nursery',
        schoolLevel: 'nursery',
        subjectType: 'compulsory',
      }));

      expect(result.section).toBe('Nursery');
      expect(result.department).toBeUndefined();
      expect(result.type).toBeUndefined();
      // Requirement: creating a subject must not automatically assign it to classes
      expect(result.classIds).toEqual([]);

      // Stored metadata should also have Nursery and empty classIds
      const stored = getStoredMetadata()['sub-n-100'];
      expect(stored?.section).toBe('Nursery');
      expect(stored?.classIds).toEqual([]);
    });

    it('creates Senior Secondary subject, retains department and type without auto-attaching classes', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: {
          subject: {
            id: 'sub-s-200',
            schoolId: 'sch-1',
            title: 'Chemistry',
            code: 'CHM',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
          attachedClasses: ['cls-sss-1'],
        },
      });

      const result = await createSubject({
        name: 'Chemistry',
        code: 'CHM',
        section: 'Senior Secondary',
        department: 'Science',
        type: 'Compulsory',
        status: 'Active',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/subjects', expect.objectContaining({
        name: 'Chemistry',
        code: 'CHM',
        section: 'senior_secondary',
        schoolLevel: 'senior_secondary',
        department: 'Science',
        subjectType: 'compulsory',
      }));

      expect(result.section).toBe('Senior Secondary');
      expect(result.department).toBe('Science');
      expect(result.type).toBe('Compulsory');
      // Requirement: creating a subject must not automatically assign it to classes
      expect(result.classIds).toEqual([]);

      // Stored metadata should also preserve department and type
      const stored = getStoredMetadata()['sub-s-200'];
      expect(stored?.section).toBe('Senior Secondary');
      expect(stored?.department).toBe('Science');
      expect(stored?.type).toBe('Compulsory');
      expect(stored?.classIds).toEqual([]);
    });
  });

  describe('assignClassesToSubject', () => {
    it('successfully calls POST /subjects/:id/classes without persisting to localStorage', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: { success: true, classIds: ['cls-1', 'cls-2'] },
      });

      const res = await assignClassesToSubject('sub-1', ['cls-1', 'cls-2']);
      expect(apiClient.post).toHaveBeenCalledWith('/subjects/sub-1/classes', {
        classIds: ['cls-1', 'cls-2'],
      });
      expect(res.success).toBe(true);
      expect(res.classIds).toEqual(['cls-1', 'cls-2']);
      expect(getStoredMetadata()['sub-1']?.classIds).toBeUndefined();
    });

    it('surfaces 404 error without falling back to localStorage persistence', async () => {
      // Simulates the normalized Error returned by interceptor when route does not exist
      const notFoundError = new Error('Cannot POST /subjects/sub-1/classes');
      (notFoundError as Error & { status?: number }).status = 404;
      vi.mocked(apiClient.post).mockRejectedValueOnce(notFoundError);

      await expect(
        assignClassesToSubject('sub-1', ['cls-10', 'cls-20'])
      ).rejects.toThrow('Cannot POST /subjects/sub-1/classes');
      expect(getStoredMetadata()['sub-1']?.classIds).toBeUndefined();
    });
  });

  describe('updateSubject and metadata preservation', () => {
    it('normalizes status casing from backend lowercase to TitleCase', () => {
      const activeItem = { id: 'sub-act', title: 'Biology', status: 'active' };
      const inactiveItem = { id: 'sub-ina', title: 'Biology', status: 'inactive' };

      expect(normalizeSubject(activeItem).status).toBe('Active');
      expect(normalizeSubject(inactiveItem).status).toBe('Inactive');
    });

    it('preserves existing department and type when only status is updated', async () => {
      saveSubjectMetadata('sub-sec-1', {
        section: 'Senior Secondary',
        department: 'Science',
        type: 'Compulsory',
        status: 'Active',
      });

      vi.mocked(apiClient.patch).mockResolvedValueOnce({
        data: {
          id: 'sub-sec-1',
          title: 'Chemistry',
          code: 'CHM',
          status: 'inactive',
        },
      });

      const { updateSubject } = await import('../api/subjects.api');
      const updated = await updateSubject('sub-sec-1', { status: 'Inactive' });

      expect(apiClient.patch).toHaveBeenCalledWith('/subjects/sub-sec-1', { status: 'Inactive' });
      expect(updated.status).toBe('Inactive');
      expect(updated.department).toBe('Science');
      expect(updated.type).toBe('Compulsory');

      const meta = getStoredMetadata()['sub-sec-1'];
      expect(meta?.department).toBe('Science');
      expect(meta?.type).toBe('Compulsory');
      expect(meta?.status).toBe('Inactive');
    });
  });

  describe('deleteSubject', () => {
    it('calls DELETE /subjects/:id with no request body and removes only the deleted subject metadata', async () => {
      saveSubjectMetadata('sub-del-1', {
        section: 'Primary',
        status: 'Active',
        classIds: ['cls-1'],
      });
      saveSubjectMetadata('sub-keep-2', {
        section: 'Senior Secondary',
        department: 'Science',
        type: 'Compulsory',
        status: 'Active',
        classIds: ['cls-2'],
      });

      vi.mocked(apiClient.delete).mockResolvedValueOnce({
        data: { success: true, message: 'Subject deleted successfully' },
      });

      const result = await deleteSubject('sub-del-1');

      expect(apiClient.delete).toHaveBeenCalledTimes(1);
      expect(apiClient.delete).toHaveBeenCalledWith('/subjects/sub-del-1');
      expect(vi.mocked(apiClient.delete).mock.calls[0]).toHaveLength(1);
      expect(result).toEqual({ success: true, message: 'Subject deleted successfully' });

      const stored = getStoredMetadata();
      expect(stored['sub-del-1']).toBeUndefined();
      expect(stored['sub-keep-2']).toEqual({
        section: 'Senior Secondary',
        department: 'Science',
        type: 'Compulsory',
        status: 'Active',
        classIds: ['cls-2'],
      });
    });

    it('preserves subject metadata and propagates error when deletion fails', async () => {
      saveSubjectMetadata('sub-fail-1', {
        section: 'Junior Secondary',
        status: 'Active',
        classIds: ['cls-3'],
      });

      const apiError = new Error('Subject not found in this school');
      vi.mocked(apiClient.delete).mockRejectedValueOnce(apiError);

      await expect(deleteSubject('sub-fail-1')).rejects.toThrow(
        'Subject not found in this school'
      );

      expect(apiClient.delete).toHaveBeenCalledWith('/subjects/sub-fail-1');
      expect(getStoredMetadata()['sub-fail-1']).toEqual({
        section: 'Junior Secondary',
        status: 'Active',
        classIds: ['cls-3'],
      });
    });
  });

  describe('updated backend offering & deassignment contracts', () => {
    it('expands backend offerings with plural classIds[] into per-class SubjectOffering items', () => {
      const normalized = normalizeSubject({
        id: 'sub-backend-1',
        title: 'Biology',
        code: 'BIO',
        section: 'senior_secondary',
        department: 'Science',
        type: 'compulsory',
        classIds: ['cls-1', 'cls-2'],
        teacherIds: ['t-1'],
        offerings: [
          {
            id: 'off-row-1',
            section: 'senior_secondary',
            department: 'Science',
            type: 'compulsory',
            classIds: ['cls-1', 'cls-2'],
            teacherIds: ['t-1'],
          },
        ],
      });

      expect(normalized.offerings).toEqual([
        {
          id: 'off-row-1-cls-1',
          subjectId: 'sub-backend-1',
          classId: 'cls-1',
          teacherIds: ['t-1'],
        },
        {
          id: 'off-row-1-cls-2',
          subjectId: 'sub-backend-1',
          classId: 'cls-2',
          teacherIds: ['t-1'],
        },
      ]);
    });

    it('fetchSubjects follows pagination metadata across pages', async () => {
      vi.mocked(apiClient.get)
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'sub-1', title: 'Math', code: 'MTH', section: 'primary' }],
            meta: { page: 1, totalPages: 2, hasNextPage: true },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'sub-2', title: 'English', code: 'ENG', section: 'primary' }],
            meta: { page: 2, totalPages: 2, hasNextPage: false },
          },
        });

      const list = await fetchSubjects();

      expect(list.map((s) => s.id)).toEqual(['sub-1', 'sub-2']);
      expect(apiClient.get).toHaveBeenNthCalledWith(2, '/subjects', {
        params: { page: 2, limit: 100 },
      });
    });

    it('assignClassesToSubject normalizes backend attachedClassIds response', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: { success: true, subjectId: 'sub-1', attachedClassIds: ['cls-3'] },
      });

      const result = await assignClassesToSubject('sub-1', ['cls-3']);
      expect(result).toEqual({ success: true, classIds: ['cls-3'] });
    });

    it('removeSubjectTeacherAssignment calls DELETE /teachers/assignments/subject with DTO body', async () => {
      vi.mocked(apiClient.delete).mockResolvedValueOnce({
        data: { success: true, message: 'Subject assignment removed successfully' },
      });

      const result = await removeSubjectTeacherAssignment('t-1', 'cls-1', 'sub-1');
      expect(apiClient.delete).toHaveBeenCalledWith('/teachers/assignments/subject', {
        data: { teacherId: 't-1', classId: 'cls-1', subjectId: 'sub-1' },
      });
      expect(result.success).toBe(true);
    });
  });
});
