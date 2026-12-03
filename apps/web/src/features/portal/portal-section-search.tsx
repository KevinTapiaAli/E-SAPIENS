"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import { Icon } from "@/shared/ui/icon";
import { portalSearchExamples, searchPortalActions } from "./portal-actions";

export function PortalSectionSearch({
  role,
  user,
  pathname,
}: {
  role: WorkspaceRole;
  user: Pick<SessionUser, "roles" | "permissions">;
  pathname: string;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const resultList = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const hasQuery = !!query.trim();
  const results = hasQuery
    ? searchPortalActions(query, role, user, pathname)
    : [];
  const examples = results.length
    ? []
    : portalSearchExamples(role, user, pathname);

  function close() {
    dialog.current?.close();
  }

  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  function navigateResults(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    const links = Array.from(resultList.current?.querySelectorAll("a") ?? []);
    if (!links.length) return;
    const fromInput = event.target === input.current;
    if (fromInput && event.key === "Enter") {
      event.preventDefault();
      links[0].click();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const index = links.indexOf(event.target as HTMLAnchorElement);
    if (!fromInput && index < 0) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = fromInput ? (step > 0 ? 0 : links.length - 1) : index + step;
    (links[next] ?? input.current)?.focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="icon-button gap-2 sm:w-auto sm:px-3"
        aria-label="Buscar sección"
        title="Buscar sección"
        aria-haspopup="dialog"
        aria-controls={id}
        aria-expanded={open}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          dialog.current?.showModal();
          input.current?.focus();
          setOpen(true);
        }}
      >
        <Icon name="search" />
        <span className="hidden text-sm font-semibold sm:inline">
          Buscar sección
        </span>
      </button>
      <dialog
        ref={dialog}
        id={id}
        aria-labelledby={`${id}-title`}
        className="fixed inset-x-3 top-3 bottom-auto mx-auto my-0 w-auto max-w-lg max-h-[calc(100dvh-1.5rem)] rounded-xl border border-line bg-surface text-ink shadow-xl backdrop:bg-slate-950/40 sm:top-8"
        onKeyDown={navigateResults}
        onClose={(event) => {
          setOpen(false);
          setQuery("");
          const focused = document.activeElement;
          if (
            focused === document.body ||
            event.currentTarget.contains(focused)
          ) {
            trigger.current?.focus({ preventScroll: true });
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id={`${id}-title`} className="text-lg font-semibold">
              Buscar sección
            </h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Cerrar búsqueda"
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </div>
          <label className="form-label">
            ¿Qué quieres hacer?
            <input
              ref={input}
              type="search"
              className="form-input"
              value={query}
              maxLength={120}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <p role="status" className="mt-3 text-sm text-muted">
            {hasQuery &&
              (results.length === 0
                ? "No encontramos acciones para esa búsqueda."
                : `${results.length} ${results.length === 1 ? "resultado" : "resultados"}`)}
          </p>
          {results.length > 0 && (
            <ul ref={resultList} className="mt-2 divide-y divide-line">
              {results.map((action) => (
                <li key={action.id}>
                  <Link
                    href={action.href}
                    prefetch={false}
                    onClick={close}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-surface-soft focus-visible:bg-brand-soft"
                  >
                    <span className="grid gap-0.5">
                      <span className="text-sm font-semibold">
                        {action.label}
                      </span>
                      <span className="text-xs text-muted">
                        {action.sectionLabel}
                      </span>
                    </span>
                    <Icon
                      name="arrow"
                      className="h-4 w-4 shrink-0 text-brand"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {examples.length > 0 && (
            <div className="mt-3">
              <p className="text-sm text-muted">
                Prueba con alguna de estas acciones.
              </p>
              <ul className="mt-1 flex flex-wrap gap-x-3">
                {examples.map((example) => (
                  <li key={example.id}>
                    <button
                      type="button"
                      className="text-link min-h-11 text-left text-sm"
                      onClick={() => {
                        setQuery(example.label);
                        input.current?.focus();
                      }}
                    >
                      {example.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
