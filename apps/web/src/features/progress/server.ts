import "server-only";
import type {
  AcademicProgressSummary,
  AcademicReport,
  PublicPage,
  StudentHome,
  StudentProgress,
  StudentProgressDetail,
} from "@esapiens/contracts";
import { isRecord, isPublicPage } from "@/shared/api/public-api";

import { isResourceId } from "@/features/classroom/server";

const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const instant = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const isLearningStage = (value: unknown) =>
  typeof value === "string" &&
  ["sin_contenido", "sin_iniciar", "en_curso", "completado"].includes(value);
const uuid = (value: unknown): value is string =>
  typeof value === "string" && isResourceId(value);

const validCourse = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && uuid(value.courseId) && typeof value.course === "string";

export function isStudentHome(value: unknown): value is StudentHome {
  if (!isRecord(value)) return false;
  const { courses, nextLesson, grades } = value;
  return (
    Array.isArray(courses) &&
    courses.every(
      (course: unknown) =>
        validCourse(course) &&
        count(course.totalLessons) &&
        count(course.completedLessons) &&
        (course.percent === null ||
          (count(course.percent) && course.percent <= 100)) &&
        typeof course.stage === "string" &&
        isLearningStage(course.stage),
    ) &&
    (nextLesson === null ||
      (validCourse(nextLesson) &&
        uuid(nextLesson.id) &&
        typeof nextLesson.title === "string" &&
        typeof nextLesson.module === "string" &&
        count(nextLesson.durationMinutes))) &&
    Array.isArray(grades) &&
    grades.every(
      (grade: unknown) =>
        validCourse(grade) &&
        uuid(grade.id) &&
        uuid(grade.activityId) &&
        typeof grade.title === "string" &&
        (grade.kind === "tarea" || grade.kind === "evaluacion") &&
        count(grade.scale) &&
        grade.scale > 0 &&
        typeof grade.score === "number" &&
        grade.score >= 0 &&
        grade.score <= grade.scale &&
        instant(grade.gradedAt),
    )
  );
}

export function isProgressSummary(
  value: unknown,
): value is AcademicProgressSummary {
  return (
    isRecord(value) &&
    [
      value.enrollments,
      value.students,
      value.notStarted,
      value.inProgress,
      value.completed,
      value.withoutContent,
      value.inactive,
      value.withoutCoverage,
    ].every(count) &&
    (value.averagePercent === null ||
      (count(value.averagePercent) && value.averagePercent <= 100))
  );
}
function isStudentProgress(value: unknown): value is StudentProgress {
  return (
    isRecord(value) &&
    [
      value.id,
      value.student,
      value.courseId,
      value.course,
      value.enrollmentStatus,
      value.accountStatus,
    ].every((v) => typeof v === "string") &&
    count(value.totalLessons) &&
    count(value.completedLessons) &&
    [
      value.gradedTasks,
      value.submittedTasks,
      value.attendedClasses,
      value.finishedClasses,
      value.justifiedClasses,
    ].every(count) &&
    (value.taskAverage === null ||
      (typeof value.taskAverage === "number" &&
        value.taskAverage >= 0 &&
        value.taskAverage <= 100)) &&
    value.completedLessons <= value.totalLessons &&
    (value.percent === null ||
      (count(value.percent) && value.percent <= 100)) &&
    (value.lastActivityAt === null || instant(value.lastActivityAt)) &&
    instant(value.enrolledAt) &&
    isLearningStage(value.stage) &&
    typeof value.inactive === "boolean" &&
    typeof value.hasCoverage === "boolean"
  );
}
export function isProgressPage(
  value: unknown,
): value is PublicPage<StudentProgress> {
  return isPublicPage(value, isStudentProgress);
}
export function isProgressDetail(
  value: unknown,
): value is StudentProgressDetail {
  return (
    isRecord(value) &&
    isStudentProgress(value.enrollment) &&
    Array.isArray(value.modules) &&
    value.modules.every(
      (m: unknown) =>
        isRecord(m) &&
        typeof m.id === "string" &&
        typeof m.title === "string" &&
        count(m.totalLessons) &&
        count(m.completedLessons) &&
        m.completedLessons <= m.totalLessons &&
        (m.lastActivityAt === null || instant(m.lastActivityAt)) &&
        typeof m.available === "boolean" &&
        typeof m.hasCoverage === "boolean",
    )
  );
}

export function isReport(v: unknown): v is AcademicReport {
  if (!isRecord(v)) return false;
  const point = (p: unknown) =>
    isRecord(p) &&
    typeof p.label === "string" &&
    (p.value === null ||
      (typeof p.value === "number" &&
        Number.isFinite(p.value) &&
        p.value >= 0));
  return (
    [v.total, v.students, v.inactive, v.missing].every(count) &&
    (v.average === null ||
      (typeof v.average === "number" && Number.isFinite(v.average))) &&
    Array.isArray(v.bars) &&
    v.bars.every(point) &&
    Array.isArray(v.distribution) &&
    v.distribution.every((p) => point(p) && isRecord(p) && count(p.value)) &&
    Array.isArray(v.timeline) &&
    v.timeline.every((p) => point(p) && isRecord(p) && count(p.value))
  );
}
