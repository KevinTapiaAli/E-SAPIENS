// Reglas del formulario de fichas de biblioteca, idénticas a las de la API.
// Sin dependencias para probarlas directamente con node --test.

export const LIBRARY_TYPES = [
  { value: "libro", label: "Libro" },
  { value: "articulo", label: "Artículo" },
  { value: "guia", label: "Guía" },
  { value: "video", label: "Video" },
] as const;
export const LIBRARY_LIMITS = {
  title: [3, 200],
  description: [10, 2000],
  publisher: 200,
  year: [1000, 3000],
  authors: 10,
  author: [2, 200],
  chapters: 100,
  chapterTitle: [1, 200],
  modules: 20,
  citation: [3, 500],
  reason: [5, 500],
} as const;
export const LIBRARY_STATES = [
  { value: "todas", label: "Todas" },
  { value: "publicadas", label: "Publicadas" },
  { value: "ocultas", label: "Ocultas" },
] as const;
export const LIBRARY_ADMIN_PATH = "/portal/administrador/gestion-biblioteca";

export type AuthorRow = { key: string; name: string };
export type ChapterRow = {
  key: string;
  title: string;
  pageStart: string;
  pageEnd: string;
};
export type ModuleRow = {
  key: string;
  courseId: string;
  moduleId: string;
  citation: string;
  required: boolean;
};
export type LibraryFormState = {
  title: string;
  type: string;
  description: string;
  publisher: string;
  year: string;
  isbn: string;
  published: boolean;
  authors: AuthorRow[];
  chapters: ChapterRow[];
  modules: ModuleRow[];
};
/** Claves con la notación de la API: title, authors.0, chapters.1.pageEnd… */
export type FieldErrors = Record<string, string>;

type ExistingItem = {
  title: string;
  type: string;
  description: string;
  publisher: string | null;
  year: number | null;
  isbn: string | null;
  published: boolean;
  authors: string[];
  chapters: {
    title: string;
    pageStart: number | null;
    pageEnd: number | null;
  }[];
  modules: {
    courseId: string;
    moduleId: string;
    citation: string;
    required: boolean;
  }[];
};

export const normalizeSpaces = (value: string) =>
  value.trim().replace(/\s+/g, " ");

export function initialLibraryForm(
  newKey: () => string,
  item?: ExistingItem,
): LibraryFormState {
  return {
    title: item?.title ?? "",
    type: item?.type ?? "libro",
    description: item?.description ?? "",
    publisher: item?.publisher ?? "",
    year: item?.year ? String(item.year) : "",
    isbn: item?.isbn ?? "",
    published: item?.published ?? false,
    authors: (item?.authors ?? []).map((name) => ({ key: newKey(), name })),
    chapters: (item?.chapters ?? []).map((chapter) => ({
      key: newKey(),
      title: chapter.title,
      pageStart: chapter.pageStart ? String(chapter.pageStart) : "",
      pageEnd: chapter.pageEnd ? String(chapter.pageEnd) : "",
    })),
    modules: (item?.modules ?? []).map((link) => ({
      key: newKey(),
      courseId: link.courseId,
      moduleId: link.moduleId,
      citation: link.citation,
      required: link.required,
    })),
  };
}

/** Mueve un elemento una posición; fuera de rango devuelve la misma lista. */
export function moveItem<T>(list: readonly T[], index: number, delta: -1 | 1) {
  const target = index + delta;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length)
    return [...list];
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
export const removeItem = <T>(list: readonly T[], index: number) =>
  list.filter((_, position) => position !== index);

/** ISBN-10 o ISBN-13 con dígito de control; se aceptan guiones. */
export function isValidIsbn(value: string): boolean {
  const text = value.trim().toUpperCase();
  if (!/^[0-9X-]+$/.test(text)) return false;
  const digits = text.replace(/-/g, "");
  if (/^\d{9}[\dX]$/.test(digits)) {
    const sum = [...digits].reduce(
      (total, char, index) =>
        total + (char === "X" ? 10 : Number(char)) * (10 - index),
      0,
    );
    return sum % 11 === 0;
  }
  if (/^\d{13}$/.test(digits)) {
    const sum = [...digits].reduce(
      (total, char, index) => total + Number(char) * (index % 2 ? 3 : 1),
      0,
    );
    return sum % 10 === 0;
  }
  return false;
}

const integer = (value: string) =>
  /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
const lengthBetween = (value: string, [min, max]: readonly number[]) =>
  value.length >= min && value.length <= max;

export function validateLibraryForm(state: LibraryFormState): FieldErrors {
  const errors: FieldErrors = {};
  const { title, description, chapters, modules } = LIBRARY_LIMITS;
  if (!lengthBetween(state.title.trim(), title))
    errors.title = "El título debe tener entre 3 y 200 caracteres.";
  if (!LIBRARY_TYPES.some((type) => type.value === state.type))
    errors.type = "Elige un tipo: libro, artículo, guía o video.";
  if (!lengthBetween(state.description.trim(), description))
    errors.description =
      "La descripción debe tener entre 10 y 2000 caracteres.";
  if (normalizeSpaces(state.publisher).length > LIBRARY_LIMITS.publisher)
    errors.publisher = "La editorial debe tener como máximo 200 caracteres.";
  if (state.year.trim()) {
    const year = integer(state.year);
    if (year === null || year < 1000 || year > 3000)
      errors.year = "El año debe estar entre 1000 y 3000.";
  }
  if (state.isbn.trim() && !isValidIsbn(state.isbn))
    errors.isbn = "Escribe un ISBN-10 o ISBN-13 válido.";

  if (state.authors.length > LIBRARY_LIMITS.authors)
    errors.authors = "Agrega como máximo 10 autores.";
  const seenAuthors = new Set<string>();
  state.authors.forEach((author, index) => {
    const name = normalizeSpaces(author.name);
    if (!lengthBetween(name, LIBRARY_LIMITS.author))
      errors[`authors.${index}`] =
        "Cada autor debe tener entre 2 y 200 caracteres.";
    else if (seenAuthors.has(name.toLowerCase()))
      errors[`authors.${index}`] = "No repitas autores.";
    seenAuthors.add(name.toLowerCase());
  });

  if (state.chapters.length > chapters)
    errors.chapters = "Agrega como máximo 100 capítulos.";
  state.chapters.forEach((chapter, index) => {
    const prefix = `chapters.${index}`;
    if (!lengthBetween(chapter.title.trim(), LIBRARY_LIMITS.chapterTitle))
      errors[`${prefix}.title`] =
        "El título del capítulo debe tener entre 1 y 200 caracteres.";
    const start = chapter.pageStart.trim() ? integer(chapter.pageStart) : null;
    if (chapter.pageStart.trim() && (start === null || start < 1))
      errors[`${prefix}.pageStart`] = "La página inicial debe ser 1 o mayor.";
    if (chapter.pageEnd.trim()) {
      const end = integer(chapter.pageEnd);
      if (end === null || start === null || end < start)
        errors[`${prefix}.pageEnd`] =
          "La página final debe ser mayor o igual que la inicial, y requiere la página inicial.";
    }
  });

  if (state.modules.length > modules)
    errors.modules = "Asocia como máximo 20 módulos.";
  const seenModules = new Set<string>();
  state.modules.forEach((link, index) => {
    const prefix = `modules.${index}`;
    if (!link.moduleId)
      errors[`${prefix}.moduleId`] = "Elige un módulo válido.";
    else if (seenModules.has(link.moduleId.toLowerCase()))
      errors[`${prefix}.moduleId`] = "No repitas un módulo en la bibliografía.";
    seenModules.add(link.moduleId.toLowerCase());
    if (!lengthBetween(link.citation.trim(), LIBRARY_LIMITS.citation))
      errors[`${prefix}.citation`] =
        "La cita debe tener entre 3 y 500 caracteres.";
  });
  return errors;
}

/** Cuerpo de POST y PATCH: la ficha completa. */
export function libraryPayload(state: LibraryFormState) {
  const optional = (value: string) => normalizeSpaces(value) || null;
  const page = (value: string) => (value.trim() ? Number(value.trim()) : null);
  return {
    title: state.title.trim(),
    type: state.type,
    description: state.description.trim(),
    publisher: optional(state.publisher),
    year: state.year.trim() ? Number(state.year.trim()) : null,
    isbn: state.isbn.trim() ? state.isbn.trim().toUpperCase() : null,
    authors: state.authors.map((author) => normalizeSpaces(author.name)),
    chapters: state.chapters.map((chapter) => ({
      title: chapter.title.trim(),
      pageStart: page(chapter.pageStart),
      pageEnd: page(chapter.pageEnd),
    })),
    modules: state.modules.map((link) => ({
      moduleId: link.moduleId,
      citation: link.citation.trim(),
      required: link.required,
    })),
    published: state.published,
  };
}

/** Errores de campo de un problem+json de la API. */
export function apiFieldErrors(body: unknown): FieldErrors {
  const errors: FieldErrors = {};
  if (
    body &&
    typeof body === "object" &&
    "errors" in body &&
    Array.isArray(body.errors)
  )
    for (const error of body.errors as unknown[])
      if (
        error &&
        typeof error === "object" &&
        "field" in error &&
        "message" in error &&
        typeof error.field === "string" &&
        typeof error.message === "string"
      )
        errors[error.field] ??= error.message;
  return errors;
}

/** Mensaje en español para una respuesta fallida de la administración. */
export function libraryErrorMessage(
  status: number,
  code: string | undefined,
  fallback: string,
): string {
  if (code === "VALIDATION_ERROR")
    return "Revisa los campos marcados antes de guardar.";
  if (code === "LIBRARY_ITEM_NOT_FOUND")
    return "La ficha ya no existe. Vuelve a la lista de la biblioteca.";
  if (code === "MODULE_NOT_FOUND")
    return "Uno de los módulos elegidos ya no existe. Recarga la página y elige otro.";
  if (status === 401) return "Tu sesión venció. Inicia sesión nuevamente.";
  if (status === 403)
    return "Tu cuenta no tiene permiso para administrar la biblioteca.";
  if (status === 429)
    return "Demasiadas operaciones. Espera un minuto antes de continuar.";
  if (status >= 500)
    return "No pudimos guardar la ficha. Intenta nuevamente en unos momentos.";
  return fallback;
}

/** Textos del diálogo de confirmación para ocultar o publicar. */
export function visibilityCopy(published: boolean, title: string) {
  return published
    ? {
        action: "hide" as const,
        button: "Ocultar",
        heading: `¿Ocultar «${title}»?`,
        description:
          "Dejará de aparecer en la biblioteca pública y en Mi biblioteca de los estudiantes. No se borra: podrás publicarla de nuevo y los guardados se conservan.",
        confirm: "Sí, ocultar",
        done: "Ficha oculta.",
      }
    : {
        action: "publish" as const,
        button: "Publicar",
        heading: `¿Publicar «${title}»?`,
        description:
          "Aparecerá en la biblioteca pública con sus datos actuales.",
        confirm: "Sí, publicar",
        done: "Ficha publicada.",
      };
}

/** Motivo opcional: vacío o entre 5 y 500 caracteres. */
export function visibilityReason(value: string): {
  reason?: string;
  error?: string;
} {
  const reason = normalizeSpaces(value);
  if (!reason) return {};
  return lengthBetween(reason, LIBRARY_LIMITS.reason)
    ? { reason }
    : { error: "El motivo debe tener entre 5 y 500 caracteres." };
}

/** Filtro de la lista: valor del parámetro estado o «todas». */
export function libraryState(value: string | undefined) {
  return LIBRARY_STATES.some((state) => state.value === value)
    ? (value as (typeof LIBRARY_STATES)[number]["value"])
    : "todas";
}
