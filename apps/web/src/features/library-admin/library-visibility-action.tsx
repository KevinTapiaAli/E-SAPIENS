"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { actionFeedback } from "@/features/auth/action-feedback";
import {
  LIBRARY_LIMITS,
  libraryErrorMessage,
  visibilityCopy,
  visibilityReason,
} from "./library-form-rules";

/** Ocultar o publicar una ficha, siempre tras un diálogo de confirmación. */
export function LibraryVisibilityAction({
  item,
}: {
  item: { id: string; title: string; published: boolean };
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  const titleId = useId();
  const reasonId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = visibilityCopy(item.published, item.title);

  function close() {
    dialog.current?.close();
  }
  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const { reason, error: invalid } = visibilityReason(
      String(new FormData(event.currentTarget).get("reason") ?? ""),
    );
    if (invalid) {
      setError(invalid);
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/academic/management/library/${item.id}/${copy.action}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify(reason ? { reason } : {}),
        },
      );
      if (response.ok) {
        close();
        router.refresh();
        return;
      }
      const result = actionFeedback(
        (await response.json().catch(() => null)) as unknown,
        false,
      );
      setError(
        libraryErrorMessage(response.status, result.code, result.message),
      );
    } catch {
      setError("No pudimos conectar. Revisa tu conexión e intenta nuevamente.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`button ${item.published ? "button-secondary" : "button-success"}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {copy.button}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => {
          setError(null);
          form.current?.reset();
        }}
        className="ui-card fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto p-4 text-ink backdrop:bg-slate-950/55 sm:p-6"
      >
        <form
          ref={form}
          onSubmit={confirm}
          noValidate
          aria-busy={pending}
          className="space-y-4"
        >
          <h2 id={titleId} className="break-words text-lg font-semibold">
            {copy.heading}
          </h2>
          <p className="text-sm text-muted">{copy.description}</p>
          <label className="form-label">
            Motivo (opcional)
            <textarea
              id={reasonId}
              name="reason"
              rows={2}
              maxLength={LIBRARY_LIMITS.reason[1]}
              className="form-input"
              aria-invalid={error ? true : undefined}
            />
          </label>
          <div aria-live="polite">
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-danger bg-danger-soft p-3 text-sm text-danger"
              >
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="button button-secondary"
              onClick={close}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending}
              className={`button ${item.published ? "button-warning" : "button-success"} disabled:cursor-wait disabled:opacity-60`}
            >
              {pending ? "Guardando…" : copy.confirm}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
