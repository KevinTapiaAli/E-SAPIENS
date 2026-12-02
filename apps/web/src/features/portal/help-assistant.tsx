"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import { Icon } from "@/shared/ui/icon";
import styles from "./help-assistant.module.css";

const Conversation = dynamic(
  () => import("./help-conversation").then((module) => module.HelpConversation),
  {
    loading: () => (
      <p role="status" className="p-5 text-sm">
        Cargando ayuda…
      </p>
    ),
  },
);

export function HelpAssistant({
  role,
  roles,
  permissions,
  storageKey,
}: {
  role: WorkspaceRole;
  roles: readonly SessionUser["roles"][number][];
  permissions: readonly string[];
  storageKey: string;
}) {
  const pathname = usePathname();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);
  useEffect(() => {
    const panel = dialog.current;
    const viewport = window.visualViewport;
    if (!open || !panel || !viewport) return;

    function fitViewport() {
      if (!panel || !viewport) return;
      const bottom = Math.max(
        0,
        document.documentElement.clientHeight -
          viewport.height -
          viewport.offsetTop,
      );
      panel.style.setProperty("--help-viewport-height", viewport.height + "px");
      panel.style.setProperty("--help-viewport-bottom", bottom + "px");
    }

    fitViewport();
    viewport.addEventListener("resize", fitViewport);
    viewport.addEventListener("scroll", fitViewport);
    return () => {
      viewport.removeEventListener("resize", fitViewport);
      viewport.removeEventListener("scroll", fitViewport);
      panel.style.removeProperty("--help-viewport-height");
      panel.style.removeProperty("--help-viewport-bottom");
    };
  }, [open]);
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        ref={opener}
        type="button"
        className={styles.trigger}
        aria-label="Abrir Asistente E-SAPIENS"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setLoaded(true);
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <span aria-hidden="true" className={styles.question}>
          ?
        </span>
        <span className={styles.triggerLabel}>Ayuda</span>
      </button>
      <dialog
        ref={dialog}
        id={id}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        className={styles.panel}
        onClose={(event) => {
          setOpen(false);
          const focused = document.activeElement;
          if (
            (focused === document.body ||
              event.currentTarget.contains(focused)) &&
            opener.current?.getClientRects().length
          ) {
            opener.current.focus({ preventScroll: true });
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className={styles.layout}>
          <header className={styles.header}>
            <div>
              <h2 id={`${id}-title`} className="text-lg font-semibold">
                Asistente E-SAPIENS
              </h2>
              <p id={`${id}-description`} className="mt-1 text-xs text-muted">
                Elige una pregunta o escribe lo que quieres hacer.
              </p>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Cerrar asistente"
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </header>
          {loaded && (
            <Conversation
              role={role}
              roles={roles}
              permissions={permissions}
              pathname={pathname}
              storageKey={`esapiens:help:v1:${storageKey}:${role}`}
              open={open}
              onNavigate={close}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
