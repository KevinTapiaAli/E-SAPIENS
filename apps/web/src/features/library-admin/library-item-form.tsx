"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  LibraryModuleOption,
  ManagedLibraryItem,
} from "@esapiens/contracts";
import { actionFeedback } from "@/features/auth/action-feedback";
import { statusLabels } from "@/features/portal/navigation";
import {
  apiFieldErrors,
  initialLibraryForm,
  LIBRARY_ADMIN_PATH,
  LIBRARY_LIMITS,
  LIBRARY_TYPES,
  libraryErrorMessage,
  libraryPayload,
  moveItem,
  removeItem,
  validateLibraryForm,
  type FieldErrors,
  type LibraryFormState,
} from "./library-form-rules";

let sequence = 0;
const newKey = () => `fila-${++sequence}`;
type ListName = "authors" | "chapters" | "modules";

export function LibraryItemForm({
  item,
  options,
  canEdit = true,
}: {
  item?: ManagedLibraryItem;
  options: LibraryModuleOption[];
  canEdit?: boolean;
}) {
  const uid = useId();
  const router = useRouter();
  const busy = useRef(false);
  const [state, setState] = useState<LibraryFormState>(() =>
    initialLibraryForm(newKey, item),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const inputId = (name: string) => `${uid}-${name.replace(/\./g, "-")}`;
  const errorId = (name: string) => `${inputId(name)}-error`;
  const describe = (name: string) => ({
    id: inputId(name),
    "aria-invalid": errors[name] ? (true as const) : undefined,
    "aria-describedby": errors[name] ? errorId(name) : undefined,
  });
  const message = (name: string) =>
    errors[name] ? (
      <span
        id={errorId(name)}
        className="mt-2 block text-sm font-normal text-danger"
      >
        {errors[name]}
      </span>
    ) : null;

  function clearError(name: string) {
    if (!errors[name]) return;
    setErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  }
  function update<K extends keyof LibraryFormState>(
    key: K,
    value: LibraryFormState[K],
  ) {
    setState((current) => ({ ...current, [key]: value }));
    clearError(key);
  }
  /** Cambia una lista y descarta sus errores por posición, que ya no aplican. */
  function changeList<K extends ListName>(key: K, next: LibraryFormState[K]) {
    setState((current) => ({ ...current, [key]: next }));
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([name]) => name !== key && !name.startsWith(`${key}.`),
        ),
      ),
    );
  }
  function editRow<K extends ListName>(
    key: K,
    index: number,
    patch: Partial<LibraryFormState[K][number]>,
    field: string,
  ) {
    setState((current) => ({
      ...current,
      [key]: current[key].map((row, position) =>
        position === index ? { ...row, ...patch } : row,
      ),
    }));
    clearError(`${key}.${index}${field ? `.${field}` : ""}`);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const found = validateLibraryForm(state);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setFeedback({
        ok: false,
        message: "Revisa los campos marcados antes de guardar.",
      });
      document.getElementById(inputId(first))?.focus();
      return;
    }
    busy.current = true;
    setPending(true);
    setFeedback(null);
    let leaving = false;
    try {
      const response = await fetch(
        item
          ? `/api/academic/management/library/${item.id}`
          : "/api/academic/management/library",
        {
          method: item ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify(libraryPayload(state)),
        },
      );
      const body = (await response.json().catch(() => null)) as unknown;
      if (response.ok) {
        const created =
          !item &&
          body &&
          typeof body === "object" &&
          "itemId" in body &&
          typeof body.itemId === "string" &&
          /^[0-9a-f-]{36}$/i.test(body.itemId)
            ? body.itemId
            : null;
        if (created) {
          leaving = true;
          setNavigating(true);
          router.push(`${LIBRARY_ADMIN_PATH}/${created}?creada=1`);
          return;
        }
        setFeedback({ ok: true, message: actionFeedback(body, true).message });
        router.refresh();
        return;
      }
      const result = actionFeedback(body, false);
      setErrors(apiFieldErrors(body));
      setFeedback({
        ok: false,
        message: libraryErrorMessage(
          response.status,
          result.code,
          result.message,
        ),
      });
    } catch {
      setFeedback({
        ok: false,
        message:
          "No pudimos conectar. Revisa tu conexión e intenta nuevamente.",
      });
    } finally {
      // Al navegar tras crear, el formulario sigue bloqueado.
      if (!leaving) {
        busy.current = false;
        setPending(false);
      }
    }
  }

  const rowButton =
    "button button-secondary min-h-11 min-w-11 shrink-0 px-3 disabled:opacity-50";
  type Row = { key: string };
  // Las tres listas comparten la misma lógica de orden y borrado.
  const reorder = (list: ListName, index: number, delta: -1 | 1) =>
    changeList(list, moveItem<Row>(state[list], index, delta) as never);
  const drop = (list: ListName, index: number) =>
    changeList(list, removeItem<Row>(state[list], index) as never);
  const moveButtons = (list: ListName, index: number, label: string) => (
    <>
      <button
        type="button"
        className={rowButton}
        aria-label={`Subir ${label}`}
        disabled={index === 0}
        onClick={() => reorder(list, index, -1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={rowButton}
        aria-label={`Bajar ${label}`}
        disabled={index === state[list].length - 1}
        onClick={() => reorder(list, index, 1)}
      >
        ↓
      </button>
      <button
        type="button"
        className={rowButton}
        aria-label={`Quitar ${label}`}
        onClick={() => drop(list, index)}
      >
        Quitar
      </button>
    </>
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={pending}
      className="space-y-6"
    >
      <fieldset
        disabled={!canEdit || pending || navigating}
        className="min-w-0 space-y-6 disabled:opacity-70"
      >
        <legend className="sr-only">Ficha de biblioteca</legend>
        <section className="space-y-4" aria-labelledby={`${uid}-obra`}>
          <h2 id={`${uid}-obra`} className="text-lg font-semibold">
            Datos de la obra
          </h2>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_14rem]">
            <label className="form-label min-w-0">
              Título
              <input
                {...describe("title")}
                name="title"
                className="form-input"
                value={state.title}
                maxLength={LIBRARY_LIMITS.title[1]}
                onChange={(e) => update("title", e.target.value)}
              />
              {message("title")}
            </label>
            <label className="form-label min-w-0">
              Tipo
              <select
                {...describe("type")}
                name="type"
                className="form-input"
                value={state.type}
                onChange={(e) => update("type", e.target.value)}
              >
                {LIBRARY_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              {message("type")}
            </label>
          </div>
          <label className="form-label">
            Descripción
            <textarea
              {...describe("description")}
              name="description"
              className="form-input"
              rows={4}
              value={state.description}
              maxLength={LIBRARY_LIMITS.description[1]}
              onChange={(e) => update("description", e.target.value)}
            />
            {message("description")}
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="form-label min-w-0">
              Editorial (opcional)
              <input
                {...describe("publisher")}
                name="publisher"
                className="form-input"
                value={state.publisher}
                maxLength={LIBRARY_LIMITS.publisher}
                onChange={(e) => update("publisher", e.target.value)}
              />
              {message("publisher")}
            </label>
            <label className="form-label min-w-0">
              Año (opcional)
              <input
                {...describe("year")}
                name="year"
                className="form-input"
                inputMode="numeric"
                value={state.year}
                maxLength={4}
                onChange={(e) => update("year", e.target.value)}
              />
              {message("year")}
            </label>
            <label className="form-label min-w-0">
              ISBN (opcional)
              <input
                {...describe("isbn")}
                name="isbn"
                className="form-input"
                value={state.isbn}
                maxLength={17}
                placeholder="978-…"
                onChange={(e) => update("isbn", e.target.value)}
              />
              {message("isbn")}
            </label>
          </div>
        </section>

        <fieldset className="min-w-0 space-y-3 rounded-xl border border-line p-4">
          <legend className="px-2 font-semibold">Autores</legend>
          <p className="text-sm text-muted">
            En el orden en que figuran en la obra. Si el autor ya existe, se
            reutiliza.
          </p>
          {state.authors.length > 0 && (
            <ol className="space-y-3">
              {state.authors.map((author, index) => (
                <li key={author.key} className="flex flex-wrap items-end gap-2">
                  <label className="form-label min-w-0 grow basis-56">
                    Autor {index + 1}
                    <input
                      {...describe(`authors.${index}`)}
                      className="form-input"
                      value={author.name}
                      maxLength={LIBRARY_LIMITS.author[1]}
                      onChange={(e) =>
                        editRow("authors", index, { name: e.target.value }, "")
                      }
                    />
                    {message(`authors.${index}`)}
                  </label>
                  <div className="flex gap-2">
                    {moveButtons("authors", index, `autor ${index + 1}`)}
                  </div>
                </li>
              ))}
            </ol>
          )}
          <button
            type="button"
            id={inputId("authors")}
            className="button button-secondary disabled:opacity-50"
            disabled={state.authors.length >= LIBRARY_LIMITS.authors}
            onClick={() =>
              changeList("authors", [
                ...state.authors,
                { key: newKey(), name: "" },
              ])
            }
          >
            Agregar autor
          </button>
          {message("authors")}
        </fieldset>

        <fieldset className="min-w-0 space-y-3 rounded-xl border border-line p-4">
          <legend className="px-2 font-semibold">Capítulos</legend>
          <p className="text-sm text-muted">
            El orden de la lista es el del índice. Las páginas son opcionales.
          </p>
          {state.chapters.length > 0 && (
            <ol className="space-y-4">
              {state.chapters.map((chapter, index) => (
                <li
                  key={chapter.key}
                  className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_7rem] lg:grid-cols-[minmax(0,1fr)_7rem_7rem_auto] lg:items-end"
                >
                  <label className="form-label min-w-0">
                    Capítulo {index + 1}
                    <input
                      {...describe(`chapters.${index}.title`)}
                      className="form-input"
                      value={chapter.title}
                      maxLength={LIBRARY_LIMITS.chapterTitle[1]}
                      onChange={(e) =>
                        editRow(
                          "chapters",
                          index,
                          { title: e.target.value },
                          "title",
                        )
                      }
                    />
                    {message(`chapters.${index}.title`)}
                  </label>
                  <label className="form-label min-w-0">
                    Pág. inicial
                    <input
                      {...describe(`chapters.${index}.pageStart`)}
                      className="form-input"
                      inputMode="numeric"
                      value={chapter.pageStart}
                      maxLength={6}
                      onChange={(e) =>
                        editRow(
                          "chapters",
                          index,
                          { pageStart: e.target.value },
                          "pageStart",
                        )
                      }
                    />
                    {message(`chapters.${index}.pageStart`)}
                  </label>
                  <label className="form-label min-w-0">
                    Pág. final
                    <input
                      {...describe(`chapters.${index}.pageEnd`)}
                      className="form-input"
                      inputMode="numeric"
                      value={chapter.pageEnd}
                      maxLength={6}
                      onChange={(e) =>
                        editRow(
                          "chapters",
                          index,
                          { pageEnd: e.target.value },
                          "pageEnd",
                        )
                      }
                    />
                    {message(`chapters.${index}.pageEnd`)}
                  </label>
                  <div className="flex gap-2 sm:col-span-3 lg:col-span-1">
                    {moveButtons("chapters", index, `capítulo ${index + 1}`)}
                  </div>
                </li>
              ))}
            </ol>
          )}
          <button
            type="button"
            id={inputId("chapters")}
            className="button button-secondary disabled:opacity-50"
            disabled={state.chapters.length >= LIBRARY_LIMITS.chapters}
            onClick={() =>
              changeList("chapters", [
                ...state.chapters,
                { key: newKey(), title: "", pageStart: "", pageEnd: "" },
              ])
            }
          >
            Agregar capítulo
          </button>
          {message("chapters")}
        </fieldset>

        <fieldset className="min-w-0 space-y-3 rounded-xl border border-line p-4">
          <legend className="px-2 font-semibold">Usar como bibliografía</legend>
          <p className="text-sm text-muted">
            Elige la materia y el módulo que la citan, escribe la cita y marca
            si la lectura es obligatoria.
          </p>
          {options.length === 0 && (
            <p className="text-sm text-muted">
              Todavía no hay materias con módulos para asociar.
            </p>
          )}
          {state.modules.length > 0 && (
            <ol className="space-y-4">
              {state.modules.map((link, index) => {
                const course = options.find(
                  (option) => option.courseId === link.courseId,
                );
                return (
                  <li
                    key={link.key}
                    className="space-y-3 rounded-xl border border-line p-3 sm:p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="form-label min-w-0">
                        Materia
                        <select
                          className="form-input"
                          value={link.courseId}
                          onChange={(e) =>
                            editRow(
                              "modules",
                              index,
                              { courseId: e.target.value, moduleId: "" },
                              "moduleId",
                            )
                          }
                        >
                          <option value="">Elige una materia</option>
                          {options.map((option) => (
                            <option
                              key={option.courseId}
                              value={option.courseId}
                            >
                              {option.courseTitle}
                              {option.courseStatus !== "publicado"
                                ? ` (${statusLabels[option.courseStatus] ?? option.courseStatus})`
                                : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="form-label min-w-0">
                        Módulo
                        <select
                          {...describe(`modules.${index}.moduleId`)}
                          className="form-input"
                          value={link.moduleId}
                          disabled={!course}
                          onChange={(e) =>
                            editRow(
                              "modules",
                              index,
                              { moduleId: e.target.value },
                              "moduleId",
                            )
                          }
                        >
                          <option value="">Elige un módulo</option>
                          {course?.modules.map((module) => (
                            <option key={module.id} value={module.id}>
                              {module.order}. {module.title}
                            </option>
                          ))}
                        </select>
                        {message(`modules.${index}.moduleId`)}
                      </label>
                    </div>
                    <label className="form-label">
                      Cita
                      <textarea
                        {...describe(`modules.${index}.citation`)}
                        className="form-input"
                        rows={2}
                        value={link.citation}
                        maxLength={LIBRARY_LIMITS.citation[1]}
                        onChange={(e) =>
                          editRow(
                            "modules",
                            index,
                            { citation: e.target.value },
                            "citation",
                          )
                        }
                      />
                      {message(`modules.${index}.citation`)}
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex min-h-11 items-center gap-3 text-sm">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-brand"
                          checked={link.required}
                          onChange={(e) =>
                            editRow(
                              "modules",
                              index,
                              { required: e.target.checked },
                              "required",
                            )
                          }
                        />
                        Lectura obligatoria
                      </label>
                      <button
                        type="button"
                        className={rowButton}
                        aria-label={`Quitar bibliografía ${index + 1}`}
                        onClick={() =>
                          changeList(
                            "modules",
                            removeItem(state.modules, index),
                          )
                        }
                      >
                        Quitar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <button
            type="button"
            id={inputId("modules")}
            className="button button-secondary disabled:opacity-50"
            disabled={
              options.length === 0 ||
              state.modules.length >= LIBRARY_LIMITS.modules
            }
            onClick={() =>
              changeList("modules", [
                ...state.modules,
                {
                  key: newKey(),
                  courseId: "",
                  moduleId: "",
                  citation: "",
                  required: false,
                },
              ])
            }
          >
            Agregar módulo
          </button>
          {message("modules")}
        </fieldset>

        <label className="flex min-h-11 items-start gap-3">
          <input
            type="checkbox"
            name="published"
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            checked={state.published}
            onChange={(e) => update("published", e.target.checked)}
          />
          <span>
            <span className="font-semibold">Publicar en la biblioteca</span>
            <span className="block text-sm text-muted">
              Sin marcar, la ficha queda oculta y solo la ve la administración.
            </span>
          </span>
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="button button-primary disabled:cursor-wait disabled:opacity-60"
          >
            {pending || navigating
              ? "Guardando…"
              : item
                ? "Guardar cambios"
                : "Crear ficha"}
          </button>
          <Link href={LIBRARY_ADMIN_PATH} className="button button-secondary">
            Volver a la lista
          </Link>
        </div>
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        {feedback && (
          <div
            role={feedback.ok ? "status" : "alert"}
            className={`rounded-xl border p-4 text-sm ${feedback.ok ? "border-success bg-success-soft text-success" : "border-danger bg-danger-soft text-danger"}`}
          >
            {feedback.message}
          </div>
        )}
      </div>
    </form>
  );
}
