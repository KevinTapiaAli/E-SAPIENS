"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { actionFeedback } from "./action-feedback";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  passwordChangeError,
  validatePasswordChange,
} from "./password-rules";

export function ChangePasswordForm({ forced = false }: { forced?: boolean }) {
  const requirementsId = useId();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [done, setDone] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const current = String(data.get("currentPassword") ?? "");
    const next = String(data.get("newPassword") ?? "");
    const invalid = validatePasswordChange({
      current,
      next,
      confirm: String(data.get("confirmPassword") ?? ""),
    });
    if (invalid) {
      setFeedback({ ok: false, message: invalid });
      return;
    }
    busy.current = true;
    setPending(true);
    setShowPassword(false);
    setFeedback(null);
    try {
      const response = await fetch("/api/identity/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      if (response.ok) {
        form.reset();
        setDone(forced);
        setFeedback({
          ok: true,
          message:
            "Contraseña actualizada. Cerramos tus otras sesiones abiertas; esta sesión sigue activa.",
        });
        return;
      }
      const body = actionFeedback(
        (await response.json().catch(() => null)) as unknown,
        false,
      );
      setFeedback({
        ok: false,
        message: passwordChangeError(response.status, body.code, body.message),
      });
    } catch {
      setFeedback({
        ok: false,
        message:
          "No pudimos conectar. Revisa tu conexión e intenta nuevamente.",
      });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const type = showPassword ? "text" : "password";
  return (
    <form
      onSubmit={submit}
      className="mt-5 space-y-5"
      aria-busy={pending}
      noValidate
    >
      <fieldset disabled={pending || done} className="min-w-0 space-y-5">
        <legend className="sr-only">Cambiar contraseña</legend>
        <label className="form-label">
          {forced ? "Contraseña temporal" : "Contraseña actual"}
          <input
            name="currentPassword"
            type={type}
            autoComplete="current-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={PASSWORD_MAX_LENGTH}
            className="form-input"
          />
        </label>
        <label className="form-label">
          Nueva contraseña
          <input
            name="newPassword"
            type={type}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={PASSWORD_MAX_LENGTH}
            aria-describedby={requirementsId}
            className="form-input"
          />
        </label>
        <label className="form-label">
          Confirmar la nueva contraseña
          <input
            name="confirmPassword"
            type={type}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={PASSWORD_MAX_LENGTH}
            aria-describedby={requirementsId}
            className="form-input"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={requirementsId} className="text-sm text-muted">
            Usa una frase de {PASSWORD_MIN_LENGTH} a {PASSWORD_MAX_LENGTH}{" "}
            caracteres, distinta de la actual.
          </p>
          <button
            type="button"
            aria-pressed={showPassword}
            className="text-link min-h-11 text-sm"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "Ocultar contraseñas" : "Mostrar contraseñas"}
          </button>
        </div>
        <button
          type="submit"
          className="button button-primary w-full disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          {pending ? "Guardando…" : "Cambiar contraseña"}
        </button>
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        {feedback && (
          <div
            role={feedback.ok ? "status" : "alert"}
            className={`rounded-xl border p-4 text-sm ${feedback.ok ? "border-success bg-success-soft text-success" : "border-danger bg-danger-soft text-danger"}`}
          >
            <p>{feedback.message}</p>
            {done && (
              <button
                type="button"
                className="button button-primary mt-4"
                // Navegación completa: descarta la caché del router de vistas privadas.
                onClick={() => window.location.replace("/portal")}
              >
                Continuar a mi portal
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
