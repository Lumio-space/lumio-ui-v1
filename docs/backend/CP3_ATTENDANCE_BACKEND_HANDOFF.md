# CP3 Attendance — Backend Handoff

**Audience:** backend engineers (`lumio-api-v1`)
**Status:** Outstanding backend work. **Nothing in this document has been implemented.** It records responsibilities established during the Checkpoint 3 frontend investigation (student and parent attendance).

## 1. Current state

### What exists in the backend
`src/modules/attendance/attendance.controller.ts` exposes only:

| Method | Route | Permission |
|---|---|---|
| POST | `/v1/attendance/:classId` | `MARK_ATTENDANCE` |
| GET | `/v1/attendance/:classId?date=YYYY-MM-DD` | `VIEW_ATTENDANCE` |
| PATCH | `/v1/attendance/:classId?date=YYYY-MM-DD` | `MARK_ATTENDANCE` |

- `VIEW_ATTENDANCE` is held only by `SCHOOL_ADMIN` and `TEACHER` (`security/rbac/permission-map.ts`).
- `STUDENT` holds `GRADE_READ`, `RESULT_CARD_READ`, `ANNOUNCEMENT_READ`.
- `PARENT` holds `ANNOUNCEMENT_READ`, `GRADE_READ`.
- The only date filter is a single required `date` (`YYYY-MM-DD`) on the class endpoint. There is no range or month filter.
- No attendance code references `parent_student_links`.

### What the frontend does today
The student and parent attendance screens show an **honest "unavailable" state**. They render no attendance records, no summary and no rate, because the required endpoints and permissions do not exist.

## 2. Hard constraints

- `GET /v1/attendance/:classId` is **not** a substitute for personal attendance. It returns a whole-class roster and requires staff permission.
- The frontend must **not** use admin or class-wide attendance to simulate student or parent access, and it does not.
- Parent-child authorization must be enforced **by the backend**. A student ID supplied by the client is never proof of ownership.
- `users.id` (account) and `students.id` (student profile) are different identifiers. Contracts must state which one each field carries.

## 3. Required backend deliverables

### 3.1 Student personal attendance — `GET /v1/attendance/me`
- Authenticated student only. Resolve the student profile server-side from the JWT user and the active school (`x-school-id`).
- Return only that student's records.

### 3.2 Parent child attendance — `GET /v1/attendance/children/:studentId`
- `:studentId` is `students.id`.
- The authenticated user must be a parent, and a `parent_student_links` row must link that parent to that student **within the active school**. Otherwise return 403 (or 404 to avoid disclosing existence).
- An unrelated student's records must never be retrievable.

### 3.3 Permissions
- Add a student-self attendance read permission and a parent child-attendance read permission to `PERMISSION_MAP`.
- Do **not** grant the existing `VIEW_ATTENDANCE`, which would open the class-wide roster endpoint.
- Both routes must respect the `ATTENDANCE` subscription feature gate, as the existing controller does.

### 3.4 Date filtering
- Support `from` and `to` (`YYYY-MM-DD`), or an agreed equivalent such as `month`. Document the exact names, defaults and maximum range.

### 3.5 Server-computed summaries
- Compute the summary on the server over the **complete requested range**, independent of any pagination of `records`.
- The frontend will not derive an authoritative rate from partial or paginated records.

### 3.6 Proposed response contract (to be agreed)
```json
{
  "studentId": "<students.id>",
  "from": "YYYY-MM-DD",
  "to": "YYYY-MM-DD",
  "summary": {
    "present": 0, "absent": 0, "late": 0, "excused": 0,
    "total": 0, "attendanceRate": 0
  },
  "records": [{ "date": "YYYY-MM-DD", "status": "present|absent|late|excused" }]
}
```
The frontend normalizes statuses to `present`, `absent`, `late` and `excused`. If the backend returns other values or casing, agree the mapping.

### 3.7 Error and edge-case behaviour
Define and document:
- **Empty range:** 200 with zero summary and an empty `records` array, not an error.
- **Unauthorized role:** 403.
- **Parent not linked to the student, or the student is outside the active school:** 403 or 404.
- **No student profile for the user:** a distinct, documented error.
- **Invalid or inverted dates:** 400.
- **Missing school context:** consistent with the other school-scoped routes.

### 3.8 Child-level attendance metric in parent child context
Decide whether the parent children data should expose a single `attendance` figure. The frontend currently reads an `attendance` number from `user.children` in the session. **No backend module populates it**, and its meaning and period are undefined.
- If it should exist, define it precisely (overall or term, how it is computed, which dates) and name it unambiguously.
- If it should not, no action is needed. The frontend no longer displays it.

## 4. Related gaps (context from Checkpoint 2)
- There is no student self-profile endpoint (`/students/me`), which limits the class and enrollment context the student screens can show.
- `/parents` is admin-only (`PARENT_READ`). Its children entries carry `id`, `userId`, `fullName`, `status`, `classId`, `grade`, `section`, `relationship` and `isPrimary`, with no attendance.

## 5. Frontend readiness
Once the endpoints exist, the frontend work is to add the API client calls, React Query hooks keyed by school and `students.id`, and connect them to the existing views. The state handling and views are already in place.
