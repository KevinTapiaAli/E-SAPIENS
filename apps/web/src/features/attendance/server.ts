import "server-only";
import type {
  AttendanceState,
  StudentAttendance,
  StudentAttendanceCourse,
} from "@esapiens/contracts";
import { isRecord } from "@/shared/api/public-api";
import { isResourceId } from "@/features/classroom/server";

export const attendanceStates: AttendanceState[] = [
  "presente",
  "tarde",
  "ausente",
  "justificado",
];
const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const instant = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const percent = (v: unknown) =>
  v === null || (typeof v === "number" && v >= 0 && v <= 100);
const isState = (v: unknown): v is AttendanceState =>
  typeof v === "string" && (attendanceStates as string[]).includes(v);

function isSummary(value: Record<string, unknown>) {
  return (
    [value.present, value.late, value.absent, value.justified].every(count) &&
    percent(value.percent)
  );
}

function isCourse(value: unknown): value is StudentAttendanceCourse {
  return (
    isRecord(value) &&
    typeof value.courseId === "string" &&
    isResourceId(value.courseId) &&
    typeof value.course === "string" &&
    count(value.finished) &&
    isSummary(value) &&
    Array.isArray(value.sessions) &&
    value.sessions.every(
      (s: unknown) =>
        isRecord(s) &&
        typeof s.id === "string" &&
        typeof s.title === "string" &&
        instant(s.startsAt) &&
        instant(s.endsAt) &&
        isState(s.state) &&
        typeof s.recorded === "boolean" &&
        (s.justification === null || typeof s.justification === "string"),
    )
  );
}

export function isStudentAttendance(
  value: unknown,
): value is StudentAttendance {
  return (
    isRecord(value) &&
    isRecord(value.overall) &&
    isSummary(value.overall) &&
    count(value.overall.finished) &&
    Array.isArray(value.courses) &&
    value.courses.every(isCourse)
  );
}
