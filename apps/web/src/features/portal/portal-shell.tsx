"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import { Icon } from "@/shared/ui/icon";
import { ProfileAvatar } from "./profile-photo";
import {
  isPortalItemActive,
  portalLandingSections,
  portalNavigation,
  roleLabels,
  administrativeLabel,
} from "./navigation";
import { PortalNavigation } from "./portal-navigation";
import { PortalSectionSearch } from "./portal-section-search";
import { AgendaDrawer } from "./agenda-drawer";
import { HelpAssistant } from "./help-assistant";
import { VisitTracker } from "@/features/analytics/visit-tracker";
import { MeasurementPreference } from "@/features/analytics/measurement-preference";
import { currentPortalSpace, portalSpaces, spaceNavigation } from "./spaces";
import { usePortalPreference } from "./use-portal-preference";

export function PortalShell({
  user,
  role,
  roles,
  children,
}: {
  user: SessionUser;
  role: WorkspaceRole;
  roles: WorkspaceRole[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const menuId = useId();
  const sidebarId = useId();
  const [compact, setCompact] = usePortalPreference("esapiens:sidebar:compact");
  const dialog = useRef<HTMLDialogElement>(null);
  const menuOpener = useRef<HTMLButtonElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);
  const space = currentPortalSpace(pathname, role);
  const items = spaceNavigation(role, user, space);
  const active = portalNavigation(role, user).find((item) =>
    isPortalItemActive(pathname, item),
  );
  const base = `/portal/${role}`;
  const roleName =
    role === "administrador" ? administrativeLabel(user) : roleLabels[role];
  const initials =
    `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  const mobileSections =
    space === "gestion"
      ? ["resumen", "materias", role === "docente" ? "inscripciones" : "pagos"]
      : space === "aula"
        ? [
            "resumen",
            "cursos",
            role === "estudiante" ? "progreso" : "seguimiento",
          ]
        : portalLandingSections[role];
  const mobileItems = mobileSections
    .flatMap((section) => items.filter((item) => item.section === section))
    .slice(0, 3);
  function openMenu(button: HTMLButtonElement) {
    menuOpener.current = button;
    button.focus({ preventScroll: true });
    dialog.current?.showModal();
    setMenuOpen(true);
  }
  function closeMenu() {
    dialog.current?.close();
  }

  return (
    <div
      data-sidebar-compact={compact}
      className="portal-shell min-h-screen bg-canvas pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0"
    >
      {role === "estudiante" && pathname === "/portal/estudiante/oferta" && (
        <VisitTracker resource="/oferta" />
      )}
      <aside
        id={sidebarId}
        aria-label="Barra lateral"
        className="portal-sidebar portal-frame fixed inset-y-0 left-0 z-40 hidden overflow-y-auto border-r border-line lg:block"
      >
        <PortalNavigation
          key={space ?? "selector"}
          role={role}
          roles={roles}
          items={items}
          pathname={pathname}
          onNavigate={closeMenu}
          compact={compact}
        />
      </aside>
      <dialog
        ref={dialog}
        id={menuId}
        aria-label="Navegación del portal"
        className="portal-mobile-dialog portal-frame"
        onClose={(event) => {
          setMenuOpen(false);
          const focused = document.activeElement;
          if (
            (focused === document.body ||
              event.currentTarget.contains(focused)) &&
            menuOpener.current?.getClientRects().length
          ) {
            menuOpener.current.focus({ preventScroll: true });
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
      >
        <PortalNavigation
          key={pathname}
          role={role}
          roles={roles}
          items={items}
          pathname={pathname}
          onNavigate={closeMenu}
          mobile
        />
      </dialog>
      <header className="portal-frame sticky top-0 z-40 flex min-h-16 items-center justify-between gap-2 border-b border-line px-3 sm:gap-3 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="hidden min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface-soft lg:inline-flex"
            onClick={() => setCompact(!compact)}
            aria-label={
              compact ? "Expandir barra lateral" : "Contraer barra lateral"
            }
            title={
              compact ? "Expandir barra lateral" : "Contraer barra lateral"
            }
            aria-expanded={!compact}
            aria-controls={sidebarId}
          >
            <Icon
              name="arrow"
              className={`h-5 w-5 ${compact ? "" : "rotate-180"}`}
            />
            <span className="hidden xl:inline">
              {compact ? "Expandir" : "Contraer"}
            </span>
          </button>
          <nav aria-label="Ubicación actual" className="min-w-0 py-2">
            <p className="text-xs leading-tight text-muted">{roleName}</p>
            {active && (
              <p className="text-sm font-semibold leading-tight">
                {pathname === active.href ? (
                  <span aria-current="page">{active.label}</span>
                ) : (
                  <>
                    <Link
                      href={active.href}
                      prefetch={false}
                      className="text-link"
                    >
                      {active.label}
                    </Link>
                    <span className="sr-only" aria-current="page">
                      {" "}
                      / Detalle
                    </span>
                  </>
                )}
              </p>
            )}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <PortalSectionSearch role={role} user={user} pathname={pathname} />
          {pathname !== `${base}/agenda` &&
            user.permissions.includes(
              role === "administrador"
                ? "academic.read"
                : role === "docente"
                  ? "teaching.manage"
                  : "classroom.study",
            ) && <AgendaDrawer role={role} timeZone={user.timeZone} />}
          <HelpAssistant
            key={`${user.id}:${role}`}
            role={role}
            roles={user.roles}
            permissions={user.permissions}
            storageKey={user.id}
          />
          <ThemeToggle />
          <Link
            href={`${base}/cuenta`}
            prefetch={false}
            className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg"
            aria-label="Mi cuenta"
          >
            <span className="hidden max-w-40 truncate text-sm font-medium xl:block">
              {user.firstName} {user.lastName}
            </span>
            <ProfileAvatar initials={initials} />
          </Link>
        </div>
      </header>
      <nav
        aria-label="Cambiar de espacio"
        className="flex items-center gap-3 border-b border-line bg-surface px-3 py-1.5 sm:px-8"
      >
        <span
          aria-hidden="true"
          className="hidden text-xs font-semibold tracking-wide text-muted uppercase sm:inline"
        >
          Espacio
        </span>
        <div className="flex min-w-0 flex-1 gap-1 rounded-xl border border-line bg-surface-soft p-1 sm:flex-none">
          {(["gestion", "aula"] as const).map((option) => (
            <Link
              key={option}
              href={`${base}/${option}`}
              prefetch={false}
              aria-current={space === option ? "true" : undefined}
              className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-center text-[0.8125rem] whitespace-nowrap transition-colors sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${space === option ? "bg-surface font-semibold text-brand shadow-[inset_0_-3px_0_var(--brand),0_1px_2px_rgb(0_0_0/0.08)]" : "font-medium text-ink hover:bg-surface hover:text-brand"}`}
            >
              <Icon
                name={portalSpaces[option].icon}
                className="h-4 w-4 shrink-0 sm:h-5 sm:w-5"
              />
              {portalSpaces[option].title}
            </Link>
          ))}
        </div>
      </nav>
      <main
        id="main-content"
        tabIndex={-1}
        className="portal-content mx-auto w-full max-w-[1600px] min-w-0 p-4 sm:p-8 lg:pr-14 xl:pl-10"
      >
        {children}
      </main>
      <footer className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-6 sm:px-8">
        <p className="text-xs text-muted">
          Tu espacio de formación y gestión · E-SAPIENS
        </p>
        <MeasurementPreference />
      </footer>
      <nav
        aria-label="Accesos principales"
        style={{
          gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))`,
        }}
        className="portal-frame fixed inset-x-0 bottom-0 z-30 grid border-t border-line px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:hidden"
      >
        {mobileItems.map((item) => (
          <Link
            key={item.section}
            href={item.href}
            prefetch={false}
            aria-current={
              isPortalItemActive(pathname, item) ? "page" : undefined
            }
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs ${isPortalItemActive(pathname, item) ? "bg-brand-soft font-semibold text-brand" : "text-muted"}`}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs text-muted"
          onClick={(event) => openMenu(event.currentTarget)}
          aria-label="Abrir navegación del portal"
          aria-haspopup="dialog"
          aria-controls={menuId}
          aria-expanded={menuOpen}
        >
          <Icon name="menu" />
          Menú
        </button>
      </nav>
    </div>
  );
}
