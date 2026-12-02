"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { WorkspaceRole } from "@esapiens/contracts";
import { Icon } from "@/shared/ui/icon";
import styles from "./agenda-drawer.module.css";
const Calendar = dynamic(
  () => import("./portal-agenda").then((m) => m.PortalAgenda),
  {
    loading: () => (
      <p role="status" className="p-4 text-sm text-muted">
        Cargando…
      </p>
    ),
  },
);
export function AgendaDrawer({
  role,
  timeZone,
}: {
  role: WorkspaceRole;
  timeZone: string;
}) {
  const id = useId();
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyboard = useRef(false);
  const [state, setState] = useState({ path: pathname, visible: false });
  const open = state.path === pathname && state.visible;
  function cancelClose() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }
  function close(restore = false) {
    cancelClose();
    setState({ path: pathname, visible: false });
    if (restore) button.current?.focus();
  }
  function show() {
    cancelClose();
    setState({ path: pathname, visible: true });
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target))
        setState({ path: pathname, visible: false });
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, pathname]);
  return (
    <div
      ref={root}
      onPointerEnter={(e) => {
        if (
          e.pointerType === "mouse" &&
          window.matchMedia("(min-width: 1024px)").matches
        ) {
          keyboard.current = false;
          show();
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && !keyboard.current) {
          cancelClose();
          timer.current = setTimeout(() => close(), 220);
        }
      }}
      onFocusCapture={cancelClose}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close();
      }}
      onKeyDown={(e) => {
        keyboard.current = true;
        if (e.key === "Escape" && open) {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        }
      }}
    >
      <button
        ref={button}
        type="button"
        className={styles.trigger}
        aria-label="Abrir calendario"
        title="Calendario"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => {
          keyboard.current = e.detail === 0;
          if (open && e.detail > 0) {
            close();
            return;
          }
          show();
          if (e.detail === 0)
            requestAnimationFrame(() =>
              panel.current
                ?.querySelector<HTMLButtonElement>("button")
                ?.focus(),
            );
        }}
      >
        <Icon name="calendar" />
        <span>Calendario</span>
      </button>
      <section
        ref={panel}
        id={id}
        role="dialog"
        aria-modal="false"
        aria-labelledby={id + "-heading"}
        hidden={!open}
        className={styles.drawer}
      >
        <div className={styles.content}>
          <div className={styles.header}>
            <h2 id={id + "-heading"} className="text-lg font-semibold">
              Calendario
            </h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Cerrar calendario"
              onClick={() => close(true)}
            >
              <Icon name="close" />
            </button>
          </div>
          {open && (
            <Calendar key={role} role={role} timeZone={timeZone} compact />
          )}
          <Link
            href={`/portal/${role}/agenda`}
            className="text-link flex min-h-11 items-center justify-center text-sm"
            onClick={() => close()}
          >
            Ver agenda completa →
          </Link>
        </div>
      </section>
    </div>
  );
}
