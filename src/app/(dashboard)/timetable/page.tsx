/**
 * Timetable Page — /timetable
 *
 * Role-aware read-only weekly timetable workspace.
 */

import type { Metadata } from 'next';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { TimetableView } from '@/features/timetable';

export const metadata: Metadata = { title: 'Timetable' };

export default function TimetablePage() {
  return (
    <RoleGuard allowedRoles={['admin', 'teacher', 'parent', 'student']}>
      <TimetableView />
    </RoleGuard>
  );
}
