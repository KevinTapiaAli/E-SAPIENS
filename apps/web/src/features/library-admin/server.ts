import "server-only";
import type {
  LibraryModuleOption,
  ManagedLibraryItem,
  ManagedLibrarySummary,
  PublicPage,
} from "@esapiens/contracts";
import { isPublicPage, isRecord } from "@/shared/api/public-api";
import { isLibraryType } from "@/features/library/api";

const text = (v: unknown): v is string => typeof v === "string";
const nullableText = (v: unknown) => v === null || text(v);
const number = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const nullableNumber = (v: unknown) => v === null || number(v);

function isSummary(v: unknown): v is ManagedLibrarySummary {
  return (
    isRecord(v) &&
    text(v.id) &&
    text(v.title) &&
    isLibraryType(v.type) &&
    typeof v.published === "boolean" &&
    typeof v.publicSheet === "boolean" &&
    nullableNumber(v.year) &&
    Array.isArray(v.authors) &&
    v.authors.every(text) &&
    number(v.moduleCount) &&
    text(v.updatedAt)
  );
}

export const isManagedLibraryPage = (
  v: unknown,
): v is PublicPage<ManagedLibrarySummary> => isPublicPage(v, isSummary);

export function isManagedLibraryItem(v: unknown): v is ManagedLibraryItem {
  return (
    isSummary(v) &&
    isRecord(v) &&
    text(v.description) &&
    nullableText(v.publisher) &&
    nullableText(v.isbn) &&
    Array.isArray(v.chapters) &&
    v.chapters.every(
      (c: unknown) =>
        isRecord(c) &&
        text(c.title) &&
        nullableNumber(c.pageStart) &&
        nullableNumber(c.pageEnd),
    ) &&
    Array.isArray(v.modules) &&
    v.modules.every(
      (m: unknown) =>
        isRecord(m) &&
        [
          m.moduleId,
          m.moduleTitle,
          m.courseId,
          m.courseTitle,
          m.citation,
        ].every(text) &&
        number(m.moduleOrder) &&
        typeof m.required === "boolean",
    )
  );
}

export function isLibraryModuleOptions(v: unknown): v is LibraryModuleOption[] {
  return (
    Array.isArray(v) &&
    v.every(
      (course: unknown) =>
        isRecord(course) &&
        text(course.courseId) &&
        text(course.courseTitle) &&
        text(course.courseStatus) &&
        Array.isArray(course.modules) &&
        course.modules.every(
          (m: unknown) =>
            isRecord(m) && text(m.id) && text(m.title) && number(m.order),
        ),
    )
  );
}
