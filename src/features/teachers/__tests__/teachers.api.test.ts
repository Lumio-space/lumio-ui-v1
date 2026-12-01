import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  fetchTeachers,
  fetchMyTeacherAssignments,
  assignSubjectToTeacherBatch,
  removeFormTeacher,
  removeSubjectAssignment,
} from '../api/teachers.api';
import { apiClient } from '@/lib/api/axios';

vi.mock('@/lib/api/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('teachers.api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('fetchTeachers pagination', () => {
    it('fetches all pages when meta.hasNextPage is true so accepted teachers beyond page 1 are included', async () => {
      vi.mocked(apiClient.get)
        .mockResolvedValueOnce({
          data: {
            data: [
              {
                membershipId: 'mem-1',
                teacherId: 't-1',
                fullName: 'First Teacher',
                email: 'first@school.edu',
                status: 'active',
                joinedAt: '2026-01-01T00:00:00.000Z',
              },
            ],
            meta: { page: 1, limit: 100, total: 2, totalPages: 2, hasNextPage: true },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [
              {
                membershipId: 'mem-2',
                teacherId: 't-2',
                fullName: 'Accepted Teacher Page 2',
                email: 'accepted5days@school.edu',
                status: 'active',
                joinedAt: '2026-11-26T00:00:00.000Z',
              },
            ],
            meta: { page: 2, limit: 100, total: 2, totalPages: 2, hasNextPage: false },
          },
        });

      const teachers = await fetchTeachers();

      expect(apiClient.get).toHaveBeenNthCalledWith(1, '/teachers', {
        params: { page: 1, limit: 100 },
      });
      expect(apiClient.get).toHaveBeenNthCalledWith(2, '/teachers', {
        params: { page: 2, limit: 100 },
      });
      expect(teachers).toHaveLength(2);
      expect(teachers.map((t) => t.email)).toEqual([
        'first@school.edu',
        'accepted5days@school.edu',
      ]);
    });
  });

  it('fetchMyTeacherAssignments requests GET /teachers/me/assignments', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        classes: [{ id: 'cls-1', grade: 'JSS1', section: 'A', level: 'junior_secondary', isFormTeacher: true }],
        subjects: [{ classId: 'cls-1', subjectId: 'sub-1', subjectTitle: 'Mathematics' }],
      },
    });

    const result = await fetchMyTeacherAssignments();

    expect(apiClient.get).toHaveBeenCalledWith('/teachers/me/assignments');
    expect(result.classes).toHaveLength(1);
    expect(result.classes[0].isFormTeacher).toBe(true);
    expect(result.subjects).toHaveLength(1);
  });

  it('assignSubjectToTeacherBatch posts to POST /teachers/assign-subject-to-teacher/batch', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        success: true,
        teacherId: 't-1',
        subjectId: 'sub-1',
        classIds: ['cls-1', 'cls-2'],
      },
    });

    const result = await assignSubjectToTeacherBatch('t-1', ['cls-1', 'cls-2'], 'sub-1');

    expect(apiClient.post).toHaveBeenCalledWith('/teachers/assign-subject-to-teacher/batch', {
      teacherId: 't-1',
      classIds: ['cls-1', 'cls-2'],
      subjectId: 'sub-1',
    });
    expect(result.success).toBe(true);
    expect(result.classIds).toEqual(['cls-1', 'cls-2']);
  });

  it('removeFormTeacher calls DELETE /teachers/form-teacher/:classId', async () => {
    vi.mocked(apiClient.delete).mockResolvedValueOnce({
      data: { id: 'cls-1', formTeacher: null },
    });

    const result = await removeFormTeacher('cls-1');

    expect(apiClient.delete).toHaveBeenCalledWith('/teachers/form-teacher/cls-1');
    expect(result.formTeacher).toBeNull();
  });

  it('removeSubjectAssignment calls DELETE /teachers/assignments/subject with request body', async () => {
    vi.mocked(apiClient.delete).mockResolvedValueOnce({
      data: { success: true, message: 'Subject assignment removed successfully' },
    });

    const result = await removeSubjectAssignment('t-1', 'cls-1', 'sub-1');

    expect(apiClient.delete).toHaveBeenCalledWith('/teachers/assignments/subject', {
      data: { teacherId: 't-1', classId: 'cls-1', subjectId: 'sub-1' },
    });
    expect(result.success).toBe(true);
  });
});
