"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import {
  helpEntries,
  resolveHelp,
  suggestedHelp,
  type HelpEntry,
} from "./help-assistant-data";
import styles from "./help-assistant.module.css";

type Exchange = {
  question: string;
  answerId: string | null;
  choiceIds: string[];
};

const historyLimit = 20;
const questionLimit = 240;

function isExchange(value: unknown): value is Exchange {
  if (!value || typeof value !== "object") return false;
  const exchange = value as Partial<Exchange>;
  return (
    typeof exchange.question === "string" &&
    exchange.question.length <= questionLimit &&
    (exchange.answerId === null || typeof exchange.answerId === "string") &&
    Array.isArray(exchange.choiceIds) &&
    exchange.choiceIds.length <= 3 &&
    exchange.choiceIds.every((id) => typeof id === "string")
  );
}

function restoreHistory(key: string): Exchange[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (Array.isArray(stored))
      return stored.slice(-historyLimit).filter(isExchange);
  } catch {
    // The conversation still works when storage is unavailable.
  }
  return [];
}

export function HelpConversation({
  role,
  roles,
  permissions,
  pathname,
  storageKey,
  open,
  onNavigate,
}: {
  role: WorkspaceRole;
  roles: readonly SessionUser["roles"][number][];
  permissions: readonly string[];
  pathname: string;
  storageKey: string;
  open: boolean;
  onNavigate: () => void;
}) {
  const entries = helpEntries(role, permissions, pathname, roles);
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const suggestions = suggestedHelp(entries, pathname);
  const id = useId();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState(() => restoreHistory(storageKey));
  const input = useRef<HTMLInputElement>(null);
  const messages = useRef<HTMLDivElement>(null);
  const scrollToAnswer = useRef(false);

  useEffect(() => {
    if (open && messages.current) messages.current.scrollTop = 0;
  }, [open, pathname]);

  useEffect(() => {
    if (scrollToAnswer.current && messages.current) {
      messages.current.scrollTop = messages.current.scrollHeight;
      scrollToAnswer.current = false;
    }
  }, [history]);

  function updateHistory(next: Exchange[]) {
    setHistory(next);
    try {
      if (next.length) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // Keep the in-memory conversation if the browser blocks storage.
    }
  }
  function ask(question: string, selected?: HelpEntry) {
    const value = question.trim().slice(0, questionLimit);
    if (!value) return;
    const { answer, choices } = selected
      ? { answer: selected, choices: [] }
      : resolveHelp(value, entries, pathname);
    scrollToAnswer.current = true;
    updateHistory([
      ...history.slice(1 - historyLimit),
      {
        question: value,
        answerId: answer?.id ?? null,
        choiceIds: choices.map((entry) => entry.id),
      },
    ]);
    setQuery("");
    input.current?.focus({ preventScroll: true });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(query);
  }
  return (
    <>
      <div ref={messages} className={styles.messages}>
        {suggestions.length > 0 ? (
          <div>
            <h3 className="text-sm font-semibold">Preguntas de esta sección</h3>
            <ul className="mt-2 space-y-2">
              {suggestions.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={styles.suggestion}
                    onClick={() => ask(entry.question, entry)}
                  >
                    {entry.question}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Tu perfil no tiene secciones de ayuda habilitadas.
          </p>
        )}
        <div
          role="log"
          aria-label="Conversación de ayuda"
          aria-live="polite"
          aria-relevant="additions"
          className="mt-4 space-y-4"
        >
          {history.map((exchange, index) => {
            const answer = exchange.answerId
              ? entriesById.get(exchange.answerId)
              : undefined;
            const choices = exchange.choiceIds.flatMap((choiceId) => {
              const entry = entriesById.get(choiceId);
              return entry ? [entry] : [];
            });
            return (
              <div key={index} className="space-y-2">
                <p className={styles.questionMessage}>
                  <span className="sr-only">Tu consulta: </span>
                  {exchange.question}
                </p>
                <div className={styles.response}>
                  <p>
                    <span className="sr-only">Respuesta del asistente: </span>
                    {answer?.answer ??
                      (choices.length
                        ? "¿Qué quieres hacer? Elige la acción que necesitas."
                        : "Prueba con una acción más concreta o elige una de las preguntas de esta sección.")}
                  </p>
                  {answer?.steps && (
                    <ol className="mt-2 list-decimal space-y-1 pl-5">
                      {answer.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  )}
                  {choices.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {choices.map((entry) => (
                        <li key={entry.id}>
                          <button
                            type="button"
                            className={styles.suggestion}
                            onClick={() => ask(entry.question, entry)}
                          >
                            {entry.actionLabel}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {answer && (
                    <Link
                      href={answer.href}
                      prefetch={false}
                      className="text-link mt-2 inline-flex min-h-11 items-center text-sm font-semibold"
                      onClick={onNavigate}
                    >
                      {answer.actionLabel}
                      <span aria-hidden="true">&nbsp;→</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <form onSubmit={submit} className={styles.composer}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-sm font-semibold">
            Escribe tu consulta
          </label>
          {(history.length > 0 || query) && (
            <button
              type="button"
              aria-label="Reiniciar conversación"
              className="text-link inline-flex min-h-11 shrink-0 items-center text-xs"
              onClick={() => {
                updateHistory([]);
                setQuery("");
                if (messages.current) messages.current.scrollTop = 0;
                input.current?.focus({ preventScroll: true });
              }}
            >
              Reiniciar
            </button>
          )}
        </div>
        <div className="mt-1 flex items-end gap-2">
          <input
            ref={input}
            id={id}
            name="help-query"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={questionLimit}
            autoComplete="off"
            placeholder="Escribe lo que quieres hacer"
            className="form-input min-w-0 flex-1"
          />
          <button
            type="submit"
            disabled={!query.trim()}
            className="button button-primary shrink-0"
          >
            Enviar
          </button>
        </div>
      </form>
    </>
  );
}
