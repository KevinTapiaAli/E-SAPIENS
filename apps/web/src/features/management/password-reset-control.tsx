"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import type { AcademicPerson, SessionUser } from "@esapiens/contracts";
import { actionFeedback } from "@/features/auth/action-feedback";
import {
  canResetPassword,
  isValidResetReason,
  normalizeReason,
  passwordResetError,
  readTemporaryPassword,
  RESET_REASON_MAX_LENGTH,
  RESET_REASON_MIN_LENGTH,
} from "@/features/auth/password-rules";

export function PasswordResetControl({
  person,
  actor,
}: {
  person: AcademicPerson;
  actor: Pick<SessionUser, "id" | "roles" | "permissions">;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  const titleId = useId();
  const reasonHelpId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  );
  const [copied, setCopied] = useState<boolean | null>(null);
  if (!canResetPassword(actor, person)) return null;

  // Al cerrar (botón o Escape) la contraseña sale del estado y del DOM.
  function clear() {
    setTemporaryPassword(null);
    setCopied(null);
    setError(null);
    form.current?.reset();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const reason = normalizeReason(
      String(new FormData(event.currentTarget).get("reason") ?? ""),
    );
    if (!isValidResetReason(reason)) {
      setError(
        `El motivo debe tener entre ${RESET_REASON_MIN_LENGTH} y ${RESET_REASON_MAX_LENGTH} caracteres.`,
      );
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/identity/accounts/${person.id}/password-reset`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ reason }),
        },
      );
      const body = (await response.json().catch(() => null)) as unknown;
      const value = response.ok ? readTemporaryPassword(body) : null;
      if (value) {
        setTemporaryPassword(value);
        return;
      }
      const result = actionFeedback(body, false);
      setError(
        response.ok
          ? "No pudimos leer la contraseña temporal. Vuelve a restablecerla."
          : passwordResetError(response.status, result.code, result.message),
      );
    } catch {
      setError(
        "No se pudo confirmar el restablecimiento. Revisa tu conexión antes de intentarlo de nuevo.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function copy() {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="mt-1 min-h-11 cursor-pointer text-left text-sm font-medium text-brand"
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          dialog.current?.showModal();
        }}
      >
        Restablecer contraseña
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={clear}
        className="ui-card fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto p-4 text-ink backdrop:bg-slate-950/55 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold">
              Restablecer contraseña
            </h2>
            <p className="break-words text-sm text-muted">
              {person.firstName} {person.lastName} · {person.email}
            </p>
          </div>
          <button
            type="button"
            className="button button-secondary shrink-0"
            onClick={() => dialog.current?.close()}
          >
            Cerrar
          </button>
        </div>
        {temporaryPassword ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm">Contraseña temporal generada:</p>
            <p
              className="break-all rounded-xl border border-line bg-surface-soft p-4 font-mono text-lg tracking-wide select-all"
              aria-label="Contraseña temporal"
            >
              {temporaryPassword}
            </p>
            <div
              role="alert"
              className="rounded-xl border border-warning bg-warning-soft p-4 text-sm text-warning"
            >
              No se volverá a mostrar. Entrégala por un canal seguro; la persona
              deberá cambiarla al entrar.
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="button button-primary"
                onClick={() => void copy()}
              >
                Copiar contraseña
              </button>
              <span aria-live="polite" className="text-sm text-muted">
                {copied === true
                  ? "Copiada al portapapeles."
                  : copied === false
                    ? "No se pudo copiar; selecciónala y cópiala manualmente."
                    : ""}
              </span>
            </div>
            <p className="text-sm text-muted">
              Se cerraron todas las sesiones abiertas de esta cuenta.
            </p>
          </div>
        ) : (
          <form
            ref={form}
            onSubmit={submit}
            className="mt-4 space-y-4"
            aria-busy={pending}
            noValidate
          >
            <fieldset disabled={pending} className="min-w-0 space-y-4">
              <p className="text-sm text-muted">
                Se generará una contraseña temporal, se cerrarán todas sus
                sesiones y deberá cambiarla al entrar. La acción queda
                registrada con tu nombre y el motivo.
              </p>
              <label className="form-label">
                Motivo del restablecimiento
                <textarea
                  name="reason"
                  required
                  minLength={RESET_REASON_MIN_LENGTH}
                  maxLength={RESET_REASON_MAX_LENGTH}
                  rows={2}
                  aria-describedby={reasonHelpId}
                  className="form-input"
                />
              </label>
              <p id={reasonHelpId} className="text-xs text-muted">
                Entre {RESET_REASON_MIN_LENGTH} y {RESET_REASON_MAX_LENGTH}{" "}
                caracteres.
              </p>
              <button
                type="submit"
                className="button button-warning disabled:opacity-60"
              >
                {pending ? "Restableciendo…" : "Confirmar restablecimiento"}
              </button>
            </fieldset>
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-danger bg-danger-soft p-4 text-sm text-danger"
              >
                {error}
              </p>
            )}
          </form>
        )}
      </dialog>
    </>
  );
}
